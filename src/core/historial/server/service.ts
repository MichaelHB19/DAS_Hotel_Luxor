import "server-only";
import { and, count, desc, eq, gte, ilike, lte, or } from "drizzle-orm";
import type { z } from "zod";
import type { Paginated } from "@/core/common/pagination";
import {
    type estadiaSchema,
    type historialSearchSchema,
    RETENCION_ANIOS,
} from "@/core/historial/domain/schemas";
import { type Actor, registrarBitacora } from "@/server/common/bitacora";
import {
    AppErrors,
    type AsyncAppResult,
    err,
    ok,
} from "@/server/common/responses";
import { db } from "@/server/drizzle/db";
import { historial, huespedes } from "@/server/drizzle/schemas";

type Estadia = z.infer<typeof estadiaSchema>;
type Search = z.infer<typeof historialSearchSchema>;

/** Consultar historial (ESP-0021): más reciente primero; búsqueda <= 2 s por índice (RNF-0003). */
export async function consultarHistorial(
    p: Search,
): AsyncAppResult<Paginated<Estadia>> {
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
            p.huespedId ? eq(historial.huespedId, p.huespedId) : undefined,
            p.desde ? gte(historial.fechaIngreso, p.desde) : undefined,
            p.hasta ? lte(historial.fechaIngreso, p.hasta) : undefined,
            term
                ? or(
                      ilike(huespedes.nombres, term),
                      ilike(huespedes.apellidos, term),
                      ilike(huespedes.numDocumento, term),
                  )
                : undefined,
        );
        const rows = await db
            .select({ h: historial, hu: huespedes })
            .from(historial)
            .innerJoin(huespedes, eq(huespedes.id, historial.huespedId))
            .where(where)
            .orderBy(desc(historial.fechaIngreso), desc(historial.createdAt))
            .limit(p.perPage)
            .offset((p.page - 1) * p.perPage);
        const [{ total }] = await db
            .select({ total: count() })
            .from(historial)
            .innerJoin(huespedes, eq(huespedes.id, historial.huespedId))
            .where(where);
        return ok({
            items: rows.map(({ h, hu }) => ({
                id: h.id,
                huespedId: h.huespedId,
                huespedNombre: `${hu.nombres} ${hu.apellidos}`,
                huespedDocumento: hu.numDocumento,
                reservaId: h.reservaId,
                fechaIngreso: h.fechaIngreso,
                fechaSalida: h.fechaSalida,
                tipoHabitacion: h.tipoHabitacion,
                observaciones: h.observaciones,
                estado: "CONCLUIDA" as const,
                createdAt: h.createdAt.toISOString(),
            })),
            total: Number(total),
            page: p.page,
            perPage: p.perPage,
            pageCount: Math.ceil(Number(total) / p.perPage),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

/** ESP-0022: una estadía Concluida es inmutable. */
export async function editarEstadia(): AsyncAppResult<never> {
    return err(AppErrors.conflict({ reason: "AVI_0008" }));
}

/** ESP-0023: solo si venció la política de retención (3 años). */
export async function eliminarEstadia(
    actor: Actor,
    id: string,
): AsyncAppResult<{ id: string }> {
    try {
        const [e] = await db
            .select()
            .from(historial)
            .where(eq(historial.id, id));
        if (!e) return err(AppErrors.notFound({ targets: ["id"] }));
        const limite = new Date();
        limite.setFullYear(limite.getFullYear() - RETENCION_ANIOS);
        if (e.fechaSalida > limite.toISOString().slice(0, 10))
            return err(AppErrors.conflict({ reason: "ERR_0007" }));
        await db.delete(historial).where(eq(historial.id, id));
        await registrarBitacora(actor, "historial.eliminar", "historial", id);
        return ok({ id });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}
