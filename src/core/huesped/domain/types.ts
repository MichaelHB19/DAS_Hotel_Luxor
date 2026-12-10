import type { z } from "zod";
import type {
    createHuespedSchema,
    historialHuespedSchema,
    huespedSchema,
    huespedSearchSchema,
    updateHuespedSchema,
} from "./schemas";

export type Huesped = z.infer<typeof huespedSchema>;
export type CreateHuesped = z.infer<typeof createHuespedSchema>;
export type UpdateHuesped = z.infer<typeof updateHuespedSchema>;
export type HuespedSearch = z.infer<typeof huespedSearchSchema>;
export type HistorialHuesped = z.infer<typeof historialHuespedSchema>;
