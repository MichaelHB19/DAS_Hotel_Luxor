import type { z } from "zod";
import type {
    createPagoSchema,
    pagoSchema,
    pagoSearchSchema,
    updatePagoSchema,
} from "./schemas";

export type Pago = z.infer<typeof pagoSchema>;
export type CreatePago = z.infer<typeof createPagoSchema>;
export type UpdatePago = z.infer<typeof updatePagoSchema>;
export type PagoSearch = z.infer<typeof pagoSearchSchema>;
