import { z } from "zod";
import {
    isoDateSchema,
    paginatedSchema,
    paginationQuerySchema,
    todayISO,
} from "@/core/common/pagination";

export const TIPOS_DOCUMENTO = [
    "DNI",
    "PASAPORTE",
    "CARNE_EXTRANJERIA",
] as const;
export const tipoDocumentoSchema = z.enum(TIPOS_DOCUMENTO);
export const sexoSchema = z.enum(["MASCULINO", "FEMENINO"]);

/** Visitas a partir de las cuales el huésped se muestra como "Frecuente" (WIR_0024). */
export const VISITAS_FRECUENTE = 3;

const soloLetras = z
    .string()
    .trim()
    .min(1, "Obligatorio")
    .max(120)
    .regex(/^[\p{L}\s'.-]+$/u, "Solo letras y espacios");

export const huespedSchema = z.object({
    id: z.string(),
    tipoDocumento: tipoDocumentoSchema,
    numDocumento: z.string(),
    nombres: z.string(),
    apellidos: z.string(),
    fechaNacimiento: z.string().nullable(),
    nacionalidad: z.string(),
    sexo: sexoSchema,
    telefono: z.string(),
    correo: z.string().nullable(),
    procedencia: z.string().nullable(),
    frecuenciaVisitas: z.number().int(),
    categoria: z.enum(["FRECUENTE", "OCASIONAL"]),
    createdAt: z.string(),
    updatedAt: z.string(),
});

const camposEditables = {
    nombres: soloLetras,
    apellidos: soloLetras,
    fechaNacimiento: isoDateSchema
        .refine((v) => v < todayISO(), "Debe ser anterior a hoy")
        .nullable()
        .optional(),
    nacionalidad: z.string().trim().min(1, "Obligatorio").max(80),
    sexo: sexoSchema,
    telefono: z
        .string()
        .trim()
        .regex(/^\d{9}$/, "Debe tener 9 dígitos"),
    correo: z.email("Correo inválido").nullable().optional(),
    procedencia: z.string().trim().max(120).nullable().optional(),
};

export const createHuespedSchema = z
    .object({
        tipoDocumento: tipoDocumentoSchema,
        numDocumento: z.string().trim().min(5, "Mínimo 5 caracteres").max(20),
        ...camposEditables,
    })
    .superRefine((v, ctx) => {
        if (v.tipoDocumento === "DNI" && !/^\d{8}$/.test(v.numDocumento)) {
            ctx.addIssue({
                code: "custom",
                path: ["numDocumento"],
                message: "El DNI tiene 8 dígitos",
            });
        }
    });

/** El tipo y número de documento no se editan después del alta (ESP-0019). */
export const updateHuespedSchema = z.object(camposEditables).partial();

export const huespedSearchSchema = paginationQuerySchema.extend({
    q: z.string().trim().default(""),
    nacionalidad: z.string().trim().default(""),
});

export const paginatedHuespedesSchema = paginatedSchema(huespedSchema);

export const historialHuespedSchema = z.object({
    huesped: huespedSchema,
    estadias: z.array(
        z.object({
            id: z.string(),
            reservaId: z.string(),
            fechaIngreso: z.string(),
            fechaSalida: z.string(),
            tipoHabitacion: z.string(),
            observaciones: z.string().nullable(),
        }),
    ),
});
