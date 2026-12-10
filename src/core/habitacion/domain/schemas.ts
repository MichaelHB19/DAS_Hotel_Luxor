import { z } from "zod";
import { isoDateSchema } from "@/core/common/pagination";

export const TIPOS_HABITACION = [
    "SIMPLE",
    "MATRIMONIAL",
    "DOBLE",
    "TRIPLE",
    "FAMILIAR",
    "SUITE",
] as const;
export const ESTADOS_HABITACION = [
    "DISPONIBLE",
    "RESERVADA",
    "OCUPADA",
    "MANTENIMIENTO",
] as const;
export const tipoHabitacionSchema = z.enum(TIPOS_HABITACION);
export const estadoHabitacionSchema = z.enum(ESTADOS_HABITACION);

export const habitacionSchema = z.object({
    id: z.string(),
    numero: z.string(),
    tipo: tipoHabitacionSchema,
    capacidadMaxima: z.number().int(),
    tarifaBase: z.number(),
    piso: z.string(),
    estado: estadoHabitacionSchema,
    descripcion: z.string().nullable(),
    observaciones: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
});

/** RV_HAB_004: numérico >= 0, máximo 2 decimales. */
const tarifa = z
    .number("Tarifa inválida")
    .min(0, "Debe ser mayor o igual a 0")
    .refine(
        (v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6,
        "Máximo 2 decimales",
    );

const comunes = {
    tipo: tipoHabitacionSchema,
    capacidadMaxima: z
        .number()
        .int("Debe ser entero")
        .min(1, "Debe ser mayor a 0"),
    tarifaBase: tarifa,
    piso: z.string().trim().min(1, "Obligatorio").max(40),
    descripcion: z.string().trim().max(500).nullable().optional(),
    observaciones: z.string().trim().max(500).nullable().optional(),
};

export const createHabitacionSchema = z.object({
    numero: z.string().trim().min(1, "Obligatorio").max(20),
    ...comunes,
    estado: estadoHabitacionSchema.optional(),
});
export const updateHabitacionSchema = createHabitacionSchema.partial();

export const habitacionSearchSchema = z.object({
    q: z.string().trim().default(""),
    estado: estadoHabitacionSchema.optional(),
    tipo: tipoHabitacionSchema.optional(),
});

export const disponibilidadQuerySchema = z.object({
    fechaIngreso: isoDateSchema,
    fechaSalida: isoDateSchema,
    tipo: tipoHabitacionSchema.optional(),
    excluirReserva: z.string().optional(),
});

/** Panel de disponibilidad en tiempo real (WIR_0018). */
export const panelDisponibilidadSchema = z.object({
    total: z.number().int(),
    disponibles: z.number().int(),
    reservadas: z.number().int(),
    ocupadas: z.number().int(),
    mantenimiento: z.number().int(),
});
export const listaHabitacionesSchema = z.object({
    items: z.array(habitacionSchema),
    panel: panelDisponibilidadSchema,
});
