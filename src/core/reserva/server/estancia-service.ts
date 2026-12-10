import "server-only";
import { eq } from "drizzle-orm";
import { todayISO } from "@/core/common/pagination";
import type { Reserva } from "@/core/reserva/domain/types";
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
import {
    checkins,
    habitaciones,
    historial,
    huespedes,
    reservas,
} from "@/server/drizzle/schemas";
import {
    findReservaById,
    sincronizarEstadoHabitaciones,
    sumaPagos,
} from "./repository";

class Abort extends Error {
    constructor(readonly appError: AppError) {
        super(appError.code);
    }
}
const abort = (e: AppError): never => {
    throw new Abort(e);
};

/**
 * Regla de la arquitectura: «exigir el pago antes del check-out». Configurable con
 * CHECKOUT_REQUIERE_PAGO_TOTAL=false para permitir cuentas por cobrar (entrevista 1).
 */
const requierePagoTotal = () =>
    (process.env.CHECKOUT_REQUIERE_PAGO_TOTAL ?? "true") !== "false";

/** Check-in (WIR_0016): Confirmada → Habitación Ocupada. Orden de bloqueo: HABITACION→RESERVA→CHECKIN. */
export async function registrarCheckIn(
    actor: Actor,
    reservaId: string,
): AsyncAppResult<Reserva> {
    try {
        await db.transaction(async (tx) => {
            const [r0] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, reservaId));
            if (!r0) abort(AppErrors.notFound({ targets: ["id"] }));
            const [hab] = await tx
                .select()
                .from(habitaciones)
                .where(eq(habitaciones.id, r0.habitacionId))
                .for("update");
            const [r] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, reservaId))
                .for("update");
            if (r.estado !== "CONFIRMADA")
                abort(AppErrors.conflict({ reason: "CHK_NO_CONFIRMADA" }));
            if (r.fechaIngreso > todayISO())
                abort(AppErrors.conflict({ reason: "CHK_FUERA_DE_FECHA" }));
            if (hab.estado === "OCUPADA" || hab.estado === "MANTENIMIENTO")
                abort(AppErrors.conflict({ reason: "CHK_HAB_NO_LISTA" }));
            await tx
                .insert(checkins)
                .values({ reservaId, registradoPor: actor.id });
            await sincronizarEstadoHabitaciones(tx, hab.id);
            await registrarBitacora(
                actor,
                "checkin",
                "reserva",
                reservaId,
                { habitacion: hab.numero },
                tx,
            );
        });
        return ok((await findReservaById(reservaId)) as Reserva);
    } catch (e) {
        if (e instanceof Abort) return err(e.appError);
        if (pgCode(e) === "23505")
            return err(AppErrors.conflict({ reason: "CHK_HAB_NO_LISTA" }));
        return err(AppErrors.unexpected(e));
    }
}

/**
 * Check-out (WIR_0017): cierra la estadía → reserva Concluida, habitación Disponible,
 * estadía al historial (ESP-0024, inmutable) y +1 a la frecuencia de visitas del huésped.
 * Orden de bloqueo: HABITACIONES→RESERVAS→CHECKIN→PAGOS.
 */
export async function registrarCheckOut(
    actor: Actor,
    reservaId: string,
    observaciones?: string,
): AsyncAppResult<Reserva> {
    try {
        await db.transaction(async (tx) => {
            const [r0] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, reservaId));
            if (!r0) abort(AppErrors.notFound({ targets: ["id"] }));
            const [hab] = await tx
                .select()
                .from(habitaciones)
                .where(eq(habitaciones.id, r0.habitacionId))
                .for("update");
            const [r] = await tx
                .select()
                .from(reservas)
                .where(eq(reservas.id, reservaId))
                .for("update");
            const [c] = await tx
                .select()
                .from(checkins)
                .where(eq(checkins.reservaId, reservaId))
                .for("update");
            if (!c) abort(AppErrors.conflict({ reason: "CHK_SIN_CHECKIN" }));
            if (c.fechaHoraSalida)
                abort(AppErrors.conflict({ reason: "CHK_YA_SALIO" }));
            const pagado = await sumaPagos(tx, reservaId);
            if (requierePagoTotal() && pagado + 1e-9 < Number(r.importeTotal))
                abort(AppErrors.conflict({ reason: "CHK_SALDO_PENDIENTE" }));
            const hoy = todayISO();
            await tx
                .update(checkins)
                .set({ fechaHoraSalida: new Date() })
                .where(eq(checkins.id, c.id));
            await tx
                .update(reservas)
                .set({ estado: "CONCLUIDA" })
                .where(eq(reservas.id, reservaId));
            // Salida real si fue antes de lo previsto; nunca menor al ingreso.
            const salidaReal =
                hoy < r.fechaIngreso
                    ? r.fechaIngreso
                    : hoy > r.fechaSalida
                      ? hoy
                      : hoy;
            await tx.insert(historial).values({
                huespedId: r.huespedId,
                reservaId,
                fechaIngreso: r.fechaIngreso,
                fechaSalida: salidaReal,
                tipoHabitacion: hab.tipo,
                observaciones: observaciones || null,
            });
            const [h] = await tx
                .select()
                .from(huespedes)
                .where(eq(huespedes.id, r.huespedId))
                .for("update");
            await tx
                .update(huespedes)
                .set({ frecuenciaVisitas: h.frecuenciaVisitas + 1 })
                .where(eq(huespedes.id, h.id));
            await sincronizarEstadoHabitaciones(tx, hab.id);
            await registrarBitacora(
                actor,
                "checkout",
                "reserva",
                reservaId,
                { pagado, total: Number(r.importeTotal) },
                tx,
            );
        });
        return ok((await findReservaById(reservaId)) as Reserva);
    } catch (e) {
        if (e instanceof Abort) return err(e.appError);
        return err(AppErrors.unexpected(e));
    }
}
