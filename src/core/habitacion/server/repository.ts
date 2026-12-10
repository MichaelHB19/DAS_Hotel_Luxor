import "server-only";
import { and, asc, count, eq, ilike, inArray, ne, or } from "drizzle-orm";
import type {
    Habitacion,
    HabitacionSearch,
} from "@/core/habitacion/domain/types";
import { db } from "@/server/drizzle/db";
import {
    checkins,
    type HabitacionRow,
    habitaciones,
    reservas,
} from "@/server/drizzle/schemas";

export const toHabitacion = (r: HabitacionRow): Habitacion => ({
    id: r.id,
    numero: r.numero,
    tipo: r.tipo,
    capacidadMaxima: r.capacidadMaxima,
    tarifaBase: Number(r.tarifaBase),
    piso: r.piso,
    estado: r.estado,
    descripcion: r.descripcion,
    observaciones: r.observaciones,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
});

export const findHabitaciones = ({ q, estado, tipo }: HabitacionSearch) =>
    db
        .select()
        .from(habitaciones)
        .where(
            and(
                q
                    ? or(
                          ilike(habitaciones.numero, `%${q}%`),
                          ilike(habitaciones.piso, `%${q}%`),
                      )
                    : undefined,
                estado ? eq(habitaciones.estado, estado) : undefined,
                tipo ? eq(habitaciones.tipo, tipo) : undefined,
            ),
        )
        // Listado ordenado por N° de habitación ascendente (RV_HAB_011).
        .orderBy(asc(habitaciones.numero));

export const findHabitacionById = async (id: string) =>
    (
        await db
            .select()
            .from(habitaciones)
            .where(eq(habitaciones.id, id))
            .limit(1)
    )[0] ?? null;

export const findHabitacionByNumero = async (
    numero: string,
    exceptId?: string,
) =>
    (
        await db
            .select()
            .from(habitaciones)
            .where(
                and(
                    eq(habitaciones.numero, numero),
                    exceptId ? ne(habitaciones.id, exceptId) : undefined,
                ),
            )
            .limit(1)
    )[0] ?? null;

export const insertHabitacion = async (
    values: typeof habitaciones.$inferInsert,
) => (await db.insert(habitaciones).values(values).returning())[0];

export const patchHabitacion = async (
    id: string,
    values: Partial<typeof habitaciones.$inferInsert>,
) =>
    (
        await db
            .update(habitaciones)
            .set(values)
            .where(eq(habitaciones.id, id))
            .returning()
    )[0] ?? null;

export const deleteHabitacion = async (id: string) =>
    (
        await db
            .delete(habitaciones)
            .where(eq(habitaciones.id, id))
            .returning({ id: habitaciones.id })
    )[0] ?? null;

/** RV_HAB_021..025: reservas Pendiente/Confirmada o check-in activo bloquean la baja. */
export async function habitacionEnUso(id: string): Promise<boolean> {
    const [activas] = await db
        .select({ n: count() })
        .from(reservas)
        .where(
            and(
                eq(reservas.habitacionId, id),
                inArray(reservas.estado, ["PENDIENTE", "CONFIRMADA"]),
            ),
        );
    const [enCurso] = await db
        .select({ n: count() })
        .from(checkins)
        .innerJoin(reservas, eq(checkins.reservaId, reservas.id))
        .where(
            and(
                eq(reservas.habitacionId, id),
                eq(reservas.estado, "CONFIRMADA"),
            ),
        );
    return Number(activas.n) + Number(enCurso.n) > 0;
}

export async function habitacionTieneHistorial(id: string): Promise<boolean> {
    const [r] = await db
        .select({ n: count() })
        .from(reservas)
        .where(eq(reservas.habitacionId, id));
    return Number(r.n) > 0;
}
