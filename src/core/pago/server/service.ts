import "server-only";
import { and, count, desc, eq, gte, ilike, lte, or } from "drizzle-orm";
import { type Paginated, todayISO } from "@/core/common/pagination";
import type {
    CreatePago,
    Pago,
    PagoSearch,
    UpdatePago,
} from "@/core/pago/domain/types";
import { findReservaById, sumaPagos } from "@/core/reserva/server/repository";
import { type Actor, registrarBitacora } from "@/server/common/bitacora";
import {
    type AppError,
    AppErrors,
    type AsyncAppResult,
    err,
    ok,
} from "@/server/common/responses";
import { db } from "@/server/drizzle/db";
import {
    habitaciones,
    huespedes,
    pagos,
    reservas,
} from "@/server/drizzle/schemas";

class Abort extends Error {
    constructor(readonly appError: AppError) {
        super(appError.code);
    }
}
const abort = (e: AppError): never => {
    throw new Abort(e);
};

const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

const columns = {
    id: pagos.id,
    reservaId: pagos.reservaId,
    huespedNombres: huespedes.nombres,
    huespedApellidos: huespedes.apellidos,
    habitacionNumero: habitaciones.numero,
    fecha: pagos.fecha,
    monto: pagos.monto,
    modalidadPago: pagos.modalidadPago,
    numOperacion: pagos.numOperacion,
    entidadBancaria: pagos.entidadBancaria,
    fechaAcreditacion: pagos.fechaAcreditacion,
    responsable: pagos.responsable,
    createdAt: pagos.createdAt,
};
const base = () =>
    db
        .select(columns)
        .from(pagos)
        .innerJoin(reservas, eq(reservas.id, pagos.reservaId))
        .innerJoin(huespedes, eq(huespedes.id, reservas.huespedId))
        .innerJoin(habitaciones, eq(habitaciones.id, reservas.habitacionId));

const toPago = (
    r: Awaited<ReturnType<ReturnType<typeof base>["limit"]>>[number],
): Pago => ({
    id: r.id,
    reservaId: r.reservaId,
    huespedNombre: `${r.huespedNombres} ${r.huespedApellidos}`,
    habitacionNumero: r.habitacionNumero,
    fecha: r.fecha,
    monto: Number(r.monto),
    modalidadPago: r.modalidadPago,
    numOperacion: r.numOperacion,
    entidadBancaria: r.entidadBancaria,
    fechaAcreditacion: r.fechaAcreditacion,
    responsable: r.responsable,
    createdAt: r.createdAt.toISOString(),
});

async function pagoPorId(id: string): Promise<Pago | null> {
    const [r] = await base().where(eq(pagos.id, id)).limit(1);
    return r ? toPago(r) : null;
}

/** Consultar pagos (ESP-0026): más recientes primero. */
export async function consultarPagos(
    p: PagoSearch,
): AsyncAppResult<Paginated<Pago>> {
    if (p.desde && p.hasta && p.hasta < p.desde)
        return err(
            AppErrors.invalidQuery({
                targets: ["hasta"],
                reason: "REP_RANGO_INVALIDO",
            }),
        );
    try {
        const term = p.q
            ? `%${p.q.replaceAll(/[%_\\]/g, (c) => `\\${c}`)}%`
            : "";
        const where = and(
            p.reservaId ? eq(pagos.reservaId, p.reservaId) : undefined,
            p.modalidad ? eq(pagos.modalidadPago, p.modalidad) : undefined,
            p.desde ? gte(pagos.fecha, p.desde) : undefined,
            p.hasta ? lte(pagos.fecha, p.hasta) : undefined,
            term
                ? or(
                      ilike(huespedes.nombres, term),
                      ilike(huespedes.apellidos, term),
                      ilike(huespedes.numDocumento, term),
                      ilike(pagos.numOperacion, term),
                  )
                : undefined,
        );
        const rows = await base()
            .where(where)
            .orderBy(desc(pagos.fecha), desc(pagos.createdAt))
            .limit(p.perPage)
            .offset((p.page - 1) * p.perPage);
        const [{ total }] = await db
            .select({ total: count() })
            .from(pagos)
            .innerJoin(reservas, eq(reservas.id, pagos.reservaId))
            .innerJoin(huespedes, eq(huespedes.id, reservas.huespedId))
            .where(where);
        return ok({
            items: rows.map(toPago),
            total: Number(total),
            page: p.page,
            perPage: p.perPage,
            pageCount: Math.ceil(Number(total) / p.perPage),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

async function validarMonto(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    reservaId: string,
    monto: number,
    excluirPago?: string,
) {
    const [r] = await tx
        .select()
        .from(reservas)
        .where(eq(reservas.id, reservaId))
        .for("update");
    if (!r) abort(AppErrors.notFound({ targets: ["reservaId"] }));
    if (r.estado === "CANCELADA")
        abort(AppErrors.conflict({ reason: "PAG_RESERVA_CANCELADA" }));
    let pagado = await sumaPagos(tx, reservaId);
    if (excluirPago) {
        const [p] = await tx
            .select({ m: pagos.monto })
            .from(pagos)
            .where(eq(pagos.id, excluirPago));
        pagado -= Number(p?.m ?? 0);
    }
    if (monto > Number(r.importeTotal) - pagado + 1e-9)
        abort(
            AppErrors.conflict({
                targets: ["monto"],
                reason: "PAG_EXCEDE_SALDO",
            }),
        );
}

/** ESP-0025: registrar pago (efectivo o transferencia). */
export async function registrarPago(
    actor: Actor,
    input: CreatePago,
): AsyncAppResult<Pago> {
    try {
        const id = await db.transaction(async (tx) => {
            await validarMonto(tx, input.reservaId, input.monto);
            const esTransf = input.modalidadPago === "TRANSFERENCIA";
            const [row] = await tx
                .insert(pagos)
                .values({
                    reservaId: input.reservaId,
                    fecha: input.fecha ?? todayISO(),
                    monto: money(input.monto),
                    modalidadPago: input.modalidadPago,
                    numOperacion: esTransf ? input.numOperacion : null,
                    entidadBancaria: esTransf ? input.entidadBancaria : null,
                    fechaAcreditacion: esTransf
                        ? input.fechaAcreditacion
                        : null,
                    responsable: actor.name,
                })
                .returning({ id: pagos.id });
            await registrarBitacora(
                actor,
                "pago.registrar",
                "pago",
                row.id,
                {
                    reserva: input.reservaId,
                    monto: input.monto,
                    modalidad: input.modalidadPago,
                },
                tx,
            );
            return row.id;
        });
        return ok((await pagoPorId(id)) as Pago);
    } catch (e) {
        if (e instanceof Abort) return err(e.appError);
        return err(AppErrors.unexpected(e));
    }
}

/** ESP-0027: editar pago, con registro de auditoría del antes/después (RV_PAG_030). */
export async function editarPago(
    actor: Actor,
    id: string,
    input: UpdatePago,
): AsyncAppResult<Pago> {
    try {
        const antes = await pagoPorId(id);
        if (!antes) return err(AppErrors.notFound({ targets: ["id"] }));
        await db.transaction(async (tx) => {
            await validarMonto(tx, antes.reservaId, input.monto, id);
            const esTransf = input.modalidadPago === "TRANSFERENCIA";
            await tx
                .update(pagos)
                .set({
                    fecha: input.fecha ?? antes.fecha,
                    monto: money(input.monto),
                    modalidadPago: input.modalidadPago,
                    numOperacion: esTransf ? input.numOperacion : null,
                    entidadBancaria: esTransf ? input.entidadBancaria : null,
                    fechaAcreditacion: esTransf
                        ? input.fechaAcreditacion
                        : null,
                })
                .where(eq(pagos.id, id));
            await registrarBitacora(
                actor,
                "pago.editar",
                "pago",
                id,
                {
                    antes: {
                        monto: antes.monto,
                        modalidad: antes.modalidadPago,
                        numOperacion: antes.numOperacion,
                    },
                    despues: input,
                },
                tx,
            );
        });
        return ok((await pagoPorId(id)) as Pago);
    } catch (e) {
        if (e instanceof Abort) return err(e.appError);
        return err(AppErrors.unexpected(e));
    }
}

/** ESP-0028: solo si la reserva es Pendiente o Cancelada (ERR_0008); recalcula el saldo. */
export async function eliminarPago(
    actor: Actor,
    id: string,
): AsyncAppResult<{ id: string; reservaId: string; saldoPendiente: number }> {
    try {
        const out = await db.transaction(async (tx) => {
            const [p] = await tx.select().from(pagos).where(eq(pagos.id, id));
            if (!p) abort(AppErrors.notFound({ targets: ["id"] }));
            const [r] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, p.reservaId))
                .for("update");
            if (!["PENDIENTE", "CANCELADA"].includes(r.estado))
                abort(AppErrors.conflict({ reason: "ERR_0008" }));
            await tx.delete(pagos).where(eq(pagos.id, id));
            await registrarBitacora(
                actor,
                "pago.eliminar",
                "pago",
                id,
                {
                    reserva: p.reservaId,
                    monto: p.monto,
                    modalidad: p.modalidadPago,
                },
                tx,
            );
            return p.reservaId;
        });
        const r = await findReservaById(out);
        return ok({
            id,
            reservaId: out,
            saldoPendiente: r?.saldoPendiente ?? 0,
        });
    } catch (e) {
        if (e instanceof Abort) return err(e.appError);
        return err(AppErrors.unexpected(e));
    }
}
