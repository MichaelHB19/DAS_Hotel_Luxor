import type { z } from "zod";
import type {
    createHabitacionSchema,
    estadoHabitacionSchema,
    habitacionSchema,
    habitacionSearchSchema,
    listaHabitacionesSchema,
    tipoHabitacionSchema,
    updateHabitacionSchema,
} from "./schemas";

export type Habitacion = z.infer<typeof habitacionSchema>;
export type EstadoHabitacion = z.infer<typeof estadoHabitacionSchema>;
export type TipoHabitacion = z.infer<typeof tipoHabitacionSchema>;
export type CreateHabitacion = z.infer<typeof createHabitacionSchema>;
export type UpdateHabitacion = z.infer<typeof updateHabitacionSchema>;
export type HabitacionSearch = z.infer<typeof habitacionSearchSchema>;
export type ListaHabitaciones = z.infer<typeof listaHabitacionesSchema>;
