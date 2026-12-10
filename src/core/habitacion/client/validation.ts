import { z } from "zod";
import { createHabitacionSchema } from "@/core/habitacion/domain/schemas";

/** Esquema del formulario: reutiliza el de dominio, con textos siempre string (vacío = sin valor). */
export const habitacionFormSchema = createHabitacionSchema.extend({
    descripcion: z.string().trim().max(500),
    observaciones: z.string().trim().max(500),
    estado: z.enum(["DISPONIBLE", "MANTENIMIENTO"]),
});

export type HabitacionFormValues = z.infer<typeof habitacionFormSchema>;
