import { z } from "zod";
import {
    isoDateSchema,
    paginatedSchema,
    paginationQuerySchema,
} from "@/core/common/pagination";
import {
    estadoHabitacionSchema,
    tipoHabitacionSchema,
} from "@/core/habitacion/domain/schemas";

export const ESTADOS_RESERVA = [
    "PENDIENTE",
    "CONFIRMADA",
    "CANCELADA",
    "CONCLUIDA",
] as const;
export const estadoReservaSchema = z.enum(ESTADOS_RESERVA);
export const ORIGENES = ["DIRECTO", "BOOKING", "AIRBNB"] as const;
export const origenReservaSchema = z.enum(ORIGENES);

/**
 * Transiciones del diagrama de estados (Fig. 12): Check-in/out son eventos, no estados.
 * CONFIRMADA → CANCELADA exige confirmación del operador (AVI_0002).
 */
export const TRANSICIONES_RESERVA: Record<
    (typeof ESTADOS_RESERVA)[number],
    readonly (typeof ESTADOS_RESERVA)[number][]
> = {
    PENDIENTE: ["CONFIRMADA", "CANCELADA"],
    CONFIRMADA: ["CONCLUIDA", "CANCELADA"],
    CANCELADA: [],
    CONCLUIDA: [],
};

export const reservaSchema = z.object({
    id: z.string(),
    huespedId: z.string(),
    huespedNombre: z.string(),
    huespedDocumento: z.string(),
    habitacionId: z.string(),
    habitacionNumero: z.string(),
    habitacionTipo: tipoHabitacionSchema,
    fechaIngreso: z.string(),
    fechaSalida: z.string(),
    numNoches: z.number().int(),
    tarifaNoche: z.number(),
    importeTotal: z.number(),
    pagado: z.number(),
    saldoPendiente: z.number(),
    estado: estadoReservaSchema,
    origen: origenReservaSchema,
    comision: z.number(),
    fechaCancelacion: z.string().nullable(),
    checkIn: z.string().nullable(),
    checkOut: z.string().nullable(),
    createdAt: z.string(),
});

export const createReservaSchema = z.object({
    huespedId: z.string().min(1),
    habitacionId: z.string().min(1),
    fechaIngreso: isoDateSchema,
    fechaSalida: isoDateSchema,
    /** Al crear solo Pendiente o Confirmada (SEL_0004); vacío → Pendiente. */
    estado: z.enum(["PENDIENTE", "CONFIRMADA"]).optional(),
    origen: origenReservaSchema.default("DIRECTO"),
    /** Comisión ingresada a mano para reservas de Booking/Airbnb (sin API). */
    comision: z.number().min(0).default(0),
});

export const updateReservaSchema = z.object({
    habitacionId: z.string().min(1).optional(),
    fechaIngreso: isoDateSchema.optional(),
    fechaSalida: isoDateSchema.optional(),
    estado: z.enum(["PENDIENTE", "CONFIRMADA"]).optional(),
    origen: origenReservaSchema.optional(),
    comision: z.number().min(0).optional(),
});

export const reservaSearchSchema = paginationQuerySchema.extend({
    q: z.string().trim().default(""),
    estado: estadoReservaSchema.optional(),
    desde: isoDateSchema.optional(),
    hasta: isoDateSchema.optional(),
    huespedId: z.string().optional(),
});
export const paginatedReservasSchema = paginatedSchema(reservaSchema);

export const disponibilidadSchema = z.object({
    fechaIngreso: z.string(),
    fechaSalida: z.string(),
    numNoches: z.number().int(),
    habitaciones: z.array(
        z.object({
            id: z.string(),
            numero: z.string(),
            tipo: tipoHabitacionSchema,
            capacidadMaxima: z.number().int(),
            tarifaBase: z.number(),
            estado: estadoHabitacionSchema,
            importeTotal: z.number(),
        }),
    ),
});

export const cancelarReservaSchema = z.object({
    confirmado: z.boolean().default(false),
});
