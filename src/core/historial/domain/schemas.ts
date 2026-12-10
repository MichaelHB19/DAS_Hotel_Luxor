import { z } from "zod";
import {
    isoDateSchema,
    paginatedSchema,
    paginationQuerySchema,
} from "@/core/common/pagination";

/** Política de retención del historial (entrevista 2): 3 años. */
export const RETENCION_ANIOS = 3;

export const estadiaSchema = z.object({
    id: z.string(),
    huespedId: z.string(),
    huespedNombre: z.string(),
    huespedDocumento: z.string(),
    reservaId: z.string(),
    fechaIngreso: z.string(),
    fechaSalida: z.string(),
    tipoHabitacion: z.string(),
    observaciones: z.string().nullable(),
    estado: z.literal("CONCLUIDA"),
    createdAt: z.string(),
});

export const historialSearchSchema = paginationQuerySchema.extend({
    q: z.string().trim().default(""),
    huespedId: z.string().optional(),
    desde: isoDateSchema.optional(),
    hasta: isoDateSchema.optional(),
});
export const paginatedEstadiasSchema = paginatedSchema(estadiaSchema);
