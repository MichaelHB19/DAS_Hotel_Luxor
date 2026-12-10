import "server-only";
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { VISITAS_FRECUENTE } from "@/core/huesped/domain/schemas";
import type { Huesped, HuespedSearch } from "@/core/huesped/domain/types";
import { db } from "@/server/drizzle/db";
import {
    type HuespedRow,
    historial,
    huespedes,
    reservas,
} from "@/server/drizzle/schemas";

export const toHuesped = (r: HuespedRow): Huesped => ({
    id: r.id,
    tipoDocumento: r.tipoDocumento,
    numDocumento: r.numDocumento,
    nombres: r.nombres,
    apellidos: r.apellidos,
    fechaNacimiento: r.fechaNacimiento,
    nacionalidad: r.nacionalidad,
    sexo: r.sexo,
    telefono: r.telefono,
    correo: r.correo,
    procedencia: r.procedencia,
    frecuenciaVisitas: r.frecuenciaVisitas,
    categoria:
        r.frecuenciaVisitas >= VISITAS_FRECUENTE ? "FRECUENTE" : "OCASIONAL",
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
});

export async function findHuespedesPage({
    page,
    perPage,
    q,
    nacionalidad,
}: HuespedSearch) {
    const term = q ? `%${q.replaceAll(/[%_\\]/g, (c) => `\\${c}`)}%` : "";
    const where = and(
        term
            ? or(
                  ilike(huespedes.nombres, term),
                  ilike(huespedes.apellidos, term),
                  ilike(huespedes.numDocumento, term),
                  ilike(
                      sql`${huespedes.nombres} || ' ' || ${huespedes.apellidos}`,
                      term,
                  ),
              )
            : undefined,
        nacionalidad ? ilike(huespedes.nacionalidad, nacionalidad) : undefined,
    );
    const rows = await db
        .select()
        .from(huespedes)
        .where(where)
        .orderBy(asc(huespedes.apellidos), asc(huespedes.nombres))
        .limit(perPage)
        .offset((page - 1) * perPage);
    const [{ total }] = await db
        .select({ total: count() })
        .from(huespedes)
        .where(where);
    return { rows, total: Number(total) };
}

export const findHuespedById = async (id: string) =>
    (
        await db.select().from(huespedes).where(eq(huespedes.id, id)).limit(1)
    )[0] ?? null;

export const insertHuesped = async (values: typeof huespedes.$inferInsert) =>
    (await db.insert(huespedes).values(values).returning())[0];

export const patchHuesped = async (
    id: string,
    values: Partial<typeof huespedes.$inferInsert>,
) =>
    (
        await db
            .update(huespedes)
            .set(values)
            .where(eq(huespedes.id, id))
            .returning()
    )[0] ?? null;

export async function huespedTieneRelaciones(id: string): Promise<boolean> {
    const [r] = await db
        .select({ n: count() })
        .from(reservas)
        .where(eq(reservas.huespedId, id));
    const [h] = await db
        .select({ n: count() })
        .from(historial)
        .where(eq(historial.huespedId, id));
    return Number(r.n) + Number(h.n) > 0;
}

export const deleteHuesped = async (id: string) =>
    (
        await db
            .delete(huespedes)
            .where(eq(huespedes.id, id))
            .returning({ id: huespedes.id })
    )[0] ?? null;

export const findEstadias = (huespedId: string) =>
    db
        .select()
        .from(historial)
        .where(eq(historial.huespedId, huespedId))
        .orderBy(desc(historial.fechaIngreso));
