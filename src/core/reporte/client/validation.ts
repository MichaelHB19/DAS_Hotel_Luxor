import { z } from "zod";
import { MENSAJES } from "@/core/common/mensajes";
import { isoDateSchema } from "@/core/common/pagination";
import { MODALIDADES } from "@/core/pago/domain/schemas";
import { ESTADOS_CUENTA } from "@/core/reporte/domain/schemas";

/** Filtros del formulario: la modalidad vacía significa "Todas". */
export const reporteFiltrosSchema = z
    .object({
        desde: isoDateSchema,
        hasta: isoDateSchema,
        estadoCuenta: z.enum(ESTADOS_CUENTA),
        modalidad: z.enum(["", ...MODALIDADES]),
    })
    .refine((v) => v.hasta >= v.desde, {
        path: ["hasta"],
        message: MENSAJES.REP_RANGO_INVALIDO,
    });

export type ReporteFiltros = z.infer<typeof reporteFiltrosSchema>;
