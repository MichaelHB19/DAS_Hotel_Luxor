import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Paginated } from "@/core/common/pagination";
import { diffDays } from "@/core/common/pagination";
import type {
    CreateReserva,
    Disponibilidad,
    Reserva,
    ReservaSearch,
    UpdateReserva,
} from "@/core/reserva/domain/types";
import {
    type Actor,
    pgCode,
    registrarBitacora,
} from "@/server/common/bitacora";
import {
    type AppError,
    AppErrors,
    type AsyncAppResult,
    err,
    ok,
} from "@/server/common/responses";
import { db } from "@/server/drizzle/db";
import { habitaciones, huespedes, reservas } from "@/server/drizzle/schemas";
import {
    findHabitacionesLibres,
    findReservaById,
    findReservasPage,
    sincronizarEstadoHabitaciones,
    type Tx,
} from "./repository";

/** Falla de negocio dentro de una transacción: aborta y hace rollback. */
class Abort extends Error {
    constructor(readonly appError: AppError) {
        super(appError.code);
    }
}
const abort = (e: AppError): never => {
    throw new Abort(e);
};

async function run<T>(fn: () => Promise<T>): AsyncAppResult<T> {
    try {
        return ok(await fn());
    } catch (e) {
        if (e instanceof Abort) return err(e.appError);
        // 23P01 = exclusion_violation: la restricción EXCLUDE de la BD es la última barrera contra el doble booking.
        if (pgCode(e) === "23P01")
            return err(AppErrors.conflict({ reason: "ERR_0002" }));
        return err(AppErrors.unexpected(e));
    }
}

const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

/** Bloquea la habitación (primer eslabón del orden HABITACIONES→RESERVAS→CHECKIN→PAGOS). */
async function bloquearHabitacion(tx: Tx, id: string) {
    const [h] = await tx
        .select()
        .from(habitaciones)
        .where(eq(habitaciones.id, id))
        .for("update");
    if (!h) abort(AppErrors.notFound({ targets: ["habitacionId"] }));
    return h;
}

/** RV_007: re-verifica disponibilidad bajo bloqueo. */
async function verificarDisponible(
    tx: Tx,
    habitacionId: string,
    ingreso: string,
    salida: string,
    excluir?: string,
) {
    const libres = await findHabitacionesLibres(tx, {
        fechaIngreso: ingreso,
        fechaSalida: salida,
        excluirReserva: excluir,
    });
    if (!libres.some((h) => h.id === habitacionId))
        abort(AppErrors.conflict({ reason: "ERR_0002" }));
}

function validarFechas(ingreso: string, salida: string) {
    if (salida <= ingreso)
        abort(
            AppErrors.invalidBody({
                targets: ["fechaSalida"],
                reason: "AVI_0003",
            }),
        );
}

export async function buscarReservas(
    params: ReservaSearch,
): AsyncAppResult<Paginated<Reserva>> {
    if (params.desde && params.hasta && params.hasta < params.desde) {
        return err(
            AppErrors.invalidQuery({
                targets: ["hasta"],
                reason: "REP_RANGO_INVALIDO",
            }),
        );
    }
    try {
        const { rows, total } = await findReservasPage(params);
        return ok({
            items: rows,
            total,
            page: params.page,
            perPage: params.perPage,
            pageCount: Math.ceil(total / params.perPage),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export async function obtenerReserva(id: string): AsyncAppResult<Reserva> {
    try {
        const r = await findReservaById(id);
        return r ? ok(r) : err(AppErrors.notFound({ targets: ["id"] }));
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

/** ESP-0002 + consulta de disponibilidad (WIR_0014): habitaciones libres con importe calculado. */
export async function consultarDisponibilidad(p: {
    fechaIngreso: string;
    fechaSalida: string;
    tipo?: Parameters<typeof findHabitacionesLibres>[1]["tipo"];
    excluirReserva?: string;
}): AsyncAppResult<Disponibilidad> {
    if (p.fechaSalida <= p.fechaIngreso)
        return err(
            AppErrors.invalidQuery({
                targets: ["fechaSalida"],
                reason: "AVI_0003",
            }),
        );
    try {
        const noches = diffDays(p.fechaIngreso, p.fechaSalida);
        const libres = await findHabitacionesLibres(db, p);
        return ok({
            fechaIngreso: p.fechaIngreso,
            fechaSalida: p.fechaSalida,
            numNoches: noches,
            habitaciones: libres.map((h) => ({
                id: h.id,
                numero: h.numero,
                tipo: h.tipo,
                capacidadMaxima: h.capacidadMaxima,
                tarifaBase: Number(h.tarifaBase),
                estado: h.estado,
                importeTotal:
                    Math.round(Number(h.tarifaBase) * noches * 100) / 100,
            })),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export function crearReserva(
    actor: Actor,
    input: CreateReserva,
): AsyncAppResult<Reserva> {
    return run(async () => {
        const id = await db.transaction(async (tx) => {
            validarFechas(input.fechaIngreso, input.fechaSalida);
            const hab = await bloquearHabitacion(tx, input.habitacionId);
            if (hab.estado === "MANTENIMIENTO")
                abort(AppErrors.conflict({ reason: "HAB_NO_RESERVABLE" }));
            const [h] = await tx
                .select({ id: huespedes.id })
                .from(huespedes)
                .where(eq(huespedes.id, input.huespedId));
            if (!h) abort(AppErrors.notFound({ targets: ["huespedId"] }));
            await verificarDisponible(
                tx,
                hab.id,
                input.fechaIngreso,
                input.fechaSalida,
            );
            const noches = diffDays(input.fechaIngreso, input.fechaSalida);
            const tarifa = Number(hab.tarifaBase);
            const [row] = await tx
                .insert(reservas)
                .values({
                    huespedId: input.huespedId,
                    habitacionId: hab.id,
                    fechaIngreso: input.fechaIngreso,
                    fechaSalida: input.fechaSalida,
                    numNoches: noches,
                    tarifaNoche: money(tarifa),
                    importeTotal: money(tarifa * noches),
                    estado: input.estado ?? "PENDIENTE",
                    origen: input.origen,
                    comision: money(input.comision),
                    creadoPor: actor.id,
                })
                .returning({ id: reservas.id });
            await sincronizarEstadoHabitaciones(tx, hab.id);
            await registrarBitacora(
                actor,
                "reserva.crear",
                "reserva",
                row.id,
                { habitacion: hab.numero },
                tx,
            );
            return row.id;
        });
        return (await findReservaById(id)) as Reserva;
    });
}

/** ESP-0003: editar; si cambia habitación o fechas se libera la anterior y se ocupa la nueva. */
export function editarReserva(
    actor: Actor,
    id: string,
    input: UpdateReserva,
): AsyncAppResult<Reserva> {
    return run(async () => {
        await db.transaction(async (tx) => {
            const [actual] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, id));
            if (!actual) abort(AppErrors.notFound({ targets: ["id"] }));
            if (!["PENDIENTE", "CONFIRMADA"].includes(actual.estado))
                abort(AppErrors.conflict({ reason: "RES_NO_EDITABLE" }));
            const ingreso = input.fechaIngreso ?? actual.fechaIngreso;
            const salida = input.fechaSalida ?? actual.fechaSalida;
            const habId = input.habitacionId ?? actual.habitacionId;
            validarFechas(ingreso, salida);
            // Orden de bloqueo estable por id para evitar deadlocks entre ediciones concurrentes.
            for (const hid of [...new Set([actual.habitacionId, habId])].sort())
                await bloquearHabitacion(tx, hid);
            const [hab] = await tx
                .select()
                .from(habitaciones)
                .where(eq(habitaciones.id, habId));
            if (hab.estado === "MANTENIMIENTO" && habId !== actual.habitacionId)
                abort(AppErrors.conflict({ reason: "HAB_NO_RESERVABLE" }));
            await verificarDisponible(tx, habId, ingreso, salida, id);
            const noches = diffDays(ingreso, salida);
            const tarifa =
                habId === actual.habitacionId
                    ? Number(actual.tarifaNoche)
                    : Number(hab.tarifaBase);
            await tx
                .update(reservas)
                .set({
                    habitacionId: habId,
                    fechaIngreso: ingreso,
                    fechaSalida: salida,
                    numNoches: noches,
                    tarifaNoche: money(tarifa),
                    importeTotal: money(tarifa * noches),
                    estado: input.estado ?? actual.estado,
                    origen: input.origen ?? actual.origen,
                    comision:
                        input.comision !== undefined
                            ? money(input.comision)
                            : actual.comision,
                })
                .where(eq(reservas.id, id));
            for (const hid of new Set([actual.habitacionId, habId]))
                await sincronizarEstadoHabitaciones(tx, hid);
            await registrarBitacora(
                actor,
                "reserva.editar",
                "reserva",
                id,
                input,
                tx,
            );
        });
        return (await findReservaById(id)) as Reserva;
    });
}

export function confirmarReserva(
    actor: Actor,
    id: string,
): AsyncAppResult<Reserva> {
    return run(async () => {
        await db.transaction(async (tx) => {
            const [r] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, id))
                .for("update");
            if (!r) abort(AppErrors.notFound({ targets: ["id"] }));
            if (r.estado !== "PENDIENTE")
                abort(AppErrors.conflict({ reason: "RES_ESTADO_INVALIDO" }));
            await tx
                .update(reservas)
                .set({ estado: "CONFIRMADA" })
                .where(eq(reservas.id, id));
            await sincronizarEstadoHabitaciones(tx, r.habitacionId);
            await registrarBitacora(
                actor,
                "reserva.confirmar",
                "reserva",
                id,
                undefined,
                tx,
            );
        });
        return (await findReservaById(id)) as Reserva;
    });
}

/** ESP-0004: cancelar. Pendiente/Confirmada únicamente; una Confirmada exige confirmación (AVI_0002). */
export function cancelarReserva(
    actor: Actor,
    id: string,
    confirmado: boolean,
): AsyncAppResult<Reserva> {
    return run(async () => {
        await db.transaction(async (tx) => {
            const [r] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, id))
                .for("update");
            if (!r) abort(AppErrors.notFound({ targets: ["id"] }));
            if (r.estado === "CANCELADA")
                abort(AppErrors.conflict({ reason: "RES_YA_CANCELADA" }));
            if (!["PENDIENTE", "CONFIRMADA"].includes(r.estado))
                abort(AppErrors.conflict({ reason: "RES_NO_CANCELABLE" }));
            if (r.estado === "CONFIRMADA" && !confirmado)
                abort(
                    AppErrors.unprocessableEntity({ targets: ["confirmado"] }),
                );
            const enCurso = await tx.execute(
                sql`select 1 from checkins where reserva_id = ${id} limit 1`,
            );
            if (enCurso.rows.length)
                abort(AppErrors.conflict({ reason: "RES_NO_CANCELABLE" }));
            await tx
                .update(reservas)
                .set({ estado: "CANCELADA", fechaCancelacion: new Date() })
                .where(eq(reservas.id, id));
            await sincronizarEstadoHabitaciones(tx, r.habitacionId);
            await registrarBitacora(
                actor,
                "reserva.cancelar",
                "reserva",
                id,
                undefined,
                tx,
            );
        });
        return (await findReservaById(id)) as Reserva;
    });
}
