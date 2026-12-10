import "server-only";
import { getLogger } from "@logtape/logtape";
import { db } from "@/server/drizzle/db";
import { bitacora } from "@/server/drizzle/schemas";

const logger = getLogger(["server", "bitacora"]);

export type Actor = { id: string; name: string; role?: string | null };

type Executor = Pick<typeof db, "insert">;

/**
 * Auditoría transversal. Nunca rompe la operación de negocio: si la bitácora
 * falla, se registra en el log del servidor y se sigue.
 */
export async function registrarBitacora(
    actor: Actor,
    accion: string,
    entidad?: string,
    entidadId?: string,
    detalle?: unknown,
    executor: Executor = db,
): Promise<void> {
    try {
        await executor.insert(bitacora).values({
            userId: actor.id,
            usuario: actor.name,
            accion,
            entidad,
            entidadId,
            detalle:
                detalle === undefined
                    ? undefined
                    : typeof detalle === "string"
                      ? detalle
                      : JSON.stringify(detalle),
        });
    } catch (cause) {
        logger.error("No se pudo registrar la bitácora {accion}: {cause}", {
            accion,
            cause: String(cause),
        });
    }
}

/** Código SQLSTATE de un error de pg/drizzle (23505 = unique, 23503 = FK, 23P01 = exclusión). */
export function pgCode(error: unknown): string | undefined {
    let e: unknown = error;
    for (let i = 0; i < 4 && e; i++) {
        const code = (e as { code?: unknown }).code;
        if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
        e = (e as { cause?: unknown }).cause;
    }
    return undefined;
}
