import { z } from "zod";
import { isoDateSchema } from "@/core/common/pagination";
import { modalidadPagoSchema } from "@/core/pago/domain/schemas";

export const ESTADOS_CUENTA = ["TODOS", "PAGADO", "PENDIENTE"] as const;

export const reporteQuerySchema = z.object({
    desde: isoDateSchema,
    hasta: isoDateSchema,
    estadoCuenta: z.enum(ESTADOS_CUENTA).default("TODOS"),
    modalidad: modalidadPagoSchema.optional(),
});

export const filaReporteSchema = z.object({
    reservaId: z.string(),
    huesped: z.string(),
    habitacion: z.string(),
    fechaIngreso: z.string(),
    importeTotal: z.number(),
    pagadoEnRango: z.number(),
    pagadoTotal: z.number(),
    saldoPendiente: z.number(),
    estadoCuenta: z.enum(["PAGADO", "PENDIENTE"]),
    numPagos: z.number().int(),
});

export const reporteFinancieroSchema = z.object({
    desde: z.string(),
    hasta: z.string(),
    filas: z.array(filaReporteSchema),
    totalIngresos: z.number(),
    totalPendientes: z.number(),
    totalTransacciones: z.number().int(),
    porModalidad: z.array(
        z.object({
            modalidad: modalidadPagoSchema,
            total: z.number(),
            n: z.number().int(),
        }),
    ),
    sinResultados: z.boolean(),
});

export const periodoSchema = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Periodo AAAA-MM");

export const kpiSchema = z.object({
    ocupacion: z.number(),
    ingresos: z.number(),
    huespedes: z.number().int(),
    nochesOcupadas: z.number().int(),
});

export const estadisticasSchema = z.object({
    periodo: z.string(),
    sinDatos: z.boolean(),
    actual: kpiSchema,
    anterior: kpiSchema,
    variacion: z.object({
        ocupacion: z.number().nullable(),
        ingresos: z.number().nullable(),
        huespedes: z.number().nullable(),
    }),
    ocupacionSemanal: z.array(
        z.object({ semana: z.string(), ocupacion: z.number() }),
    ),
    ingresosMensuales: z.array(
        z.object({ mes: z.string(), ingresos: z.number() }),
    ),
    registrado: z.boolean(),
});

export const registroHistoricoSchema = z.object({
    id: z.string(),
    periodo: z.string(),
    tasaOcupacion: z.number(),
    ingresos: z.number(),
    totalHuespedes: z.number().int(),
    createdAt: z.string(),
});

export const panelSchema = z.object({
    fecha: z.string(),
    habitaciones: z.object({
        total: z.number().int(),
        disponibles: z.number().int(),
        reservadas: z.number().int(),
        ocupadas: z.number().int(),
        mantenimiento: z.number().int(),
    }),
    ocupacion: z.number(),
    entradasHoy: z.number().int(),
    salidasHoy: z.number().int(),
    ingresosHoy: z.number(),
    ingresosMes: z.number(),
    dineroAcumulado: z.number(),
    cuentasPendientes: z.number(),
    proximasEntradas: z.array(
        z.object({
            reservaId: z.string(),
            huesped: z.string(),
            habitacion: z.string(),
            fechaIngreso: z.string(),
            estado: z.string(),
        }),
    ),
});
