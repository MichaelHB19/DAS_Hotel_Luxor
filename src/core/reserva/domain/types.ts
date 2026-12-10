import type { z } from "zod";
import type {
    createReservaSchema,
    disponibilidadSchema,
    estadoReservaSchema,
    reservaSchema,
    reservaSearchSchema,
    updateReservaSchema,
} from "./schemas";

export type Reserva = z.infer<typeof reservaSchema>;
export type EstadoReserva = z.infer<typeof estadoReservaSchema>;
export type CreateReserva = z.infer<typeof createReservaSchema>;
export type UpdateReserva = z.infer<typeof updateReservaSchema>;
export type ReservaSearch = z.infer<typeof reservaSearchSchema>;
export type Disponibilidad = z.infer<typeof disponibilidadSchema>;
