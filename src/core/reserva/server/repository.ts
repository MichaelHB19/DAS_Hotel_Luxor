import "server-only";
import {
    and,
    count,
    desc,
    eq,
    gte,
    ilike,
    inArray,
    lte,
    ne,
    or,
    sql,
} from "drizzle-orm";
import type { Reserva, ReservaSearch } from "@/core/reserva/domain/types";
import { db } from "@/server/drizzle/db";
import {
    checkins,
    habitaciones,
    huespedes,
    pagos,
    reservas,
} from "@/server/drizzle/schemas";

/** Ejecutor común a `db` y a una transacción de drizzle. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Executor = typeof db | Tx;

const pagadoSql = sql<string>`coalesce((select sum(${pagos.monto}) from ${pagos} where ${pagos.reservaId} = ${reservas.id}), 0)`;

export const reservaColumns = {
    id: reservas.id,
    huespedId: reservas.huespedId,
    huespedNombres: huespedes.nombres,
    huespedApellidos: huespedes.apellidos,
    huespedDocumento: huespedes.numDocumento,
    habitacionId: reservas.habitacionId,
    habitacionNumero: habitaciones.numero,
    habitacionTipo: habitaciones.tipo,
    fechaIngreso: reservas.fechaIngreso,
    fechaSalida: reservas.fechaSalida,
    numNoches: reservas.numNoches,
    tarifaNoche: reservas.tarifaNoche,
    importeTotal: reservas.importeTotal,
    pagado: pagadoSql,
    estado: reservas.estado,
    origen: reservas.origen,
    comision: reservas.comision,
    fechaCancelacion: reservas.fechaCancelacion,
    checkIn: checkins.fechaHoraIngreso,
    checkOut: checkins.fechaHoraSalida,
    createdAt: reservas.createdAt,
};
const baseQuery = (ex: Executor) =>
    ex
        .select(reservaColumns)
        .from(reservas)
        .innerJoin(huespedes, eq(huespedes.id, reservas.huespedId))
        .innerJoin(habitaciones, eq(habitaciones.id, reservas.habitacionId))
        .leftJoin(checkins, eq(checkins.reservaId, reservas.id));

type ReservaJoin = Awaited<
    ReturnType<ReturnType<typeof baseQuery>["limit"]>
>[number];

export function toReserva(r: ReservaJoin): Reserva {
    const importe = Number(r.importeTotal);
    const pagado = Number(r.pagado);
    return {
        id: r.id,
        huespedId: r.huespedId,
        huespedNombre: `${r.huespedNombres} ${r.huespedApellidos}`,
        huespedDocumento: r.huespedDocumento,
        habitacionId: r.habitacionId,
        habitacionNumero: r.habitacionNumero,
        habitacionTipo: r.habitacionTipo,
        fechaIngreso: r.fechaIngreso,
        fechaSalida: r.fechaSalida,
        numNoches: r.numNoches,
        tarifaNoche: Number(r.tarifaNoche),
        importeTotal: importe,
        pagado,
        saldoPendiente: Math.round((importe - pagado) * 100) / 100,
        estado: r.estado,
        origen: r.origen,
        comision: Number(r.comision),
        fechaCancelacion: r.fechaCancelacion?.toISOString() ?? null,
        checkIn: r.checkIn?.toISOString() ?? null,
        checkOut: r.checkOut?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
    };
}

export async function findReservaById(id: string, ex: Executor = db) {
    const [row] = await baseQuery(ex).where(eq(reservas.id, id)).limit(1);
    return row ? toReserva(row) : null;
}

export async function findReservasPage({
    page,
    perPage,
    q,
    estado,
    desde,
    hasta,
    huespedId,
}: ReservaSearch) {
    const term = q ? `%${q.replaceAll(/[%_\\]/g, (c) => `\\${c}`)}%` : "";
    const where = and(
        estado ? eq(reservas.estado, estado) : undefined,
        huespedId ? eq(reservas.huespedId, huespedId) : undefined,
        desde ? gte(reservas.fechaIngreso, desde) : undefined,
        hasta ? lte(reservas.fechaIngreso, hasta) : undefined,
        term
            ? or(
                  ilike(huespedes.nombres, term),
                  ilike(huespedes.apellidos, term),
                  ilike(huespedes.numDocumento, term),
                  ilike(habitaciones.numero, term),
              )
            : undefined,
    );
    const rows = await baseQuery(db)
        .where(where)
        .orderBy(desc(reservas.fechaIngreso), desc(reservas.createdAt))
        .limit(perPage)
        .offset((page - 1) * perPage);
    const [{ total }] = await db
        .select({ total: count() })
        .from(reservas)
        .innerJoin(huespedes, eq(huespedes.id, reservas.huespedId))
        .innerJoin(habitaciones, eq(habitaciones.id, reservas.habitacionId))
        .where(where);
    return { rows: rows.map(toReserva), total: Number(total) };
}

/** Habitaciones del tipo pedido sin reservas activas solapadas en [ingreso, salida). */
export async function findHabitacionesLibres(
    ex: Executor,
    p: {
        fechaIngreso: string;
        fechaSalida: string;
        tipo?: (typeof habitaciones.$inferSelect)["tipo"];
        excluirReserva?: string;
    },
) {
    return ex
        .select()
        .from(habitaciones)
        .where(
            and(
                ne(habitaciones.estado, "MANTENIMIENTO"),
                p.tipo ? eq(habitaciones.tipo, p.tipo) : undefined,
                sql`not exists (select 1 from ${reservas} where ${reservas.habitacionId} = ${habitaciones.id}
                    and ${inArray(reservas.estado, ["PENDIENTE", "CONFIRMADA"])}
                    ${p.excluirReserva ? sql`and ${reservas.id} <> ${p.excluirReserva}` : sql``}
                    and ${reservas.fechaIngreso} < ${p.fechaSalida} and ${reservas.fechaSalida} > ${p.fechaIngreso})`,
            ),
        )
        .orderBy(habitaciones.numero);
}

/** Pago registrado de una reserva: suma. */
export async function sumaPagos(
    ex: Executor,
    reservaId: string,
): Promise<number> {
    const [r] = await ex
        .select({ s: sql<string>`coalesce(sum(${pagos.monto}), 0)` })
        .from(pagos)
        .where(eq(pagos.reservaId, reservaId));
    return Number(r.s);
}

/**
 * Sincroniza `habitaciones.estado` con la realidad (idempotente):
 * Mantenimiento se respeta; check-in activo → Ocupada; reserva Confirmada que ya
 * debe ingresar → Reservada; si no → Disponible.
 */
export async function sincronizarEstadoHabitaciones(
    ex: Executor,
    habitacionId?: string,
): Promise<void> {
    await ex.execute(sql`
        update ${habitaciones} h set estado = case
            when exists (select 1 from ${checkins} c join ${reservas} r on r.id = c.reserva_id
                         where r.habitacion_id = h.id and c.fecha_hora_salida is null and r.estado = 'CONFIRMADA') then 'OCUPADA'::estado_habitacion
            when exists (select 1 from ${reservas} r where r.habitacion_id = h.id and r.estado = 'CONFIRMADA'
                         and r.fecha_ingreso <= current_date and r.fecha_salida > current_date
                         and not exists (select 1 from ${checkins} c where c.reserva_id = r.id)) then 'RESERVADA'::estado_habitacion
            else 'DISPONIBLE'::estado_habitacion end
        where h.estado <> 'MANTENIMIENTO' ${habitacionId ? sql`and h.id = ${habitacionId}` : sql``}
    `);
}
