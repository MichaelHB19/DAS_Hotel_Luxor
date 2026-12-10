import { z } from "zod";
import {
    isoDateSchema,
    paginatedSchema,
    paginationQuerySchema,
} from "@/core/common/pagination";

export const MODALIDADES = ["EFECTIVO", "TRANSFERENCIA"] as const;
export const modalidadPagoSchema = z.enum(MODALIDADES);

export const pagoSchema = z.object({
    id: z.string(),
    reservaId: z.string(),
    huespedNombre: z.string(),
    habitacionNumero: z.string(),
    fecha: z.string(),
    monto: z.number(),
    modalidadPago: modalidadPagoSchema,
    numOperacion: z.string().nullable(),
    entidadBancaria: z.string().nullable(),
    fechaAcreditacion: z.string().nullable(),
    responsable: z.string(),
    createdAt: z.string(),
});

const monto = z
    .number("Monto inválido")
    .positive("Debe ser mayor a 0")
    .refine(
        (v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6,
        "Máximo 2 decimales",
    );

const base = z.object({
    monto,
    modalidadPago: modalidadPagoSchema,
    /** Obligatorios solo si la modalidad es TRANSFERENCIA (sin pasarela: registro manual). */
    numOperacion: z.string().trim().min(1).max(60).nullable().optional(),
    entidadBancaria: z.string().trim().min(1).max(80).nullable().optional(),
    fechaAcreditacion: isoDateSchema.nullable().optional(),
    fecha: isoDateSchema.optional(),
});

function exigirTransferencia(v: z.infer<typeof base>, ctx: z.RefinementCtx) {
    if (v.modalidadPago !== "TRANSFERENCIA") return;
    for (const k of [
        "numOperacion",
        "entidadBancaria",
        "fechaAcreditacion",
    ] as const) {
        if (!v[k])
            ctx.addIssue({
                code: "custom",
                path: [k],
                message: "Obligatorio en transferencia",
            });
    }
}

export const createPagoSchema = base
    .extend({ reservaId: z.string().min(1) })
    .superRefine(exigirTransferencia);
export const updatePagoSchema = base.superRefine(exigirTransferencia);

export const pagoSearchSchema = paginationQuerySchema.extend({
    q: z.string().trim().default(""),
    reservaId: z.string().optional(),
    modalidad: modalidadPagoSchema.optional(),
    desde: isoDateSchema.optional(),
    hasta: isoDateSchema.optional(),
});
export const paginatedPagosSchema = paginatedSchema(pagoSchema);

export const pagoEliminadoSchema = z.object({
    id: z.string(),
    reservaId: z.string(),
    saldoPendiente: z.number(),
});
