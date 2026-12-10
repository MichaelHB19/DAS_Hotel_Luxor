import "server-only";
import { defineTool } from "@copilotkit/runtime/v2";
import { z } from "zod";
import { todayISO } from "@/core/common/pagination";
import { listarHabitaciones } from "@/core/habitacion/server/service";
import { buscarHuespedes } from "@/core/huesped/server/service";
import { consultarPagos } from "@/core/pago/server/service";
import {
    consultarEstadisticas,
    generarReporteFinanciero,
    panelDeControl,
} from "@/core/reporte/server/service";
import {
    buscarReservas,
    consultarDisponibilidad,
} from "@/core/reserva/server/service";
import type { AppResult } from "@/server/common/responses";

/** Resultado para el modelo: datos compactos o un error legible (nunca una excepción). */
function out<T>(r: AppResult<T>, shape: (d: T) => unknown = (d) => d): string {
    if (!r.ok)
        return JSON.stringify({
            error: r.error.code,
            motivo: r.error.reason ?? null,
        });
    return JSON.stringify(shape(r.data));
}
const cap = <T>(items: T[], n = 12) => ({
    mostrados: Math.min(items.length, n),
    items: items.slice(0, n),
});

const fecha = (d: string) =>
    z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .describe(d);
const tipoHab = z.enum([
    "SIMPLE",
    "MATRIMONIAL",
    "DOBLE",
    "TRIPLE",
    "FAMILIAR",
    "SUITE",
]);

/**
 * Herramientas de CONSULTA del asistente: se ejecutan en el servidor con los mismos servicios
 * que la API. Las operaciones que modifican datos son acciones del navegador con confirmación
 * explícita del usuario (ver `assistant-actions.tsx`): el modelo nunca escribe por su cuenta.
 */
export function herramientasDeConsulta() {
    return [
        defineTool({
            name: "buscar_huespedes",
            description:
                "Busca huéspedes por nombre, apellido o número de documento. Devuelve id, documento, nombre, nacionalidad, visitas y categoría.",
            parameters: z.object({ q: z.string().describe("Texto a buscar") }),
            execute: async ({ q }) =>
                out(
                    await buscarHuespedes({
                        page: 1,
                        perPage: 10,
                        q,
                        nacionalidad: "",
                    }),
                    (d) =>
                        cap(
                            d.items.map((h) => ({
                                id: h.id,
                                documento: `${h.tipoDocumento} ${h.numDocumento}`,
                                nombre: `${h.nombres} ${h.apellidos}`,
                                nacionalidad: h.nacionalidad,
                                visitas: h.frecuenciaVisitas,
                                categoria: h.categoria,
                            })),
                        ),
                ),
        }),
        defineTool({
            name: "consultar_disponibilidad",
            description:
                "Lista las habitaciones libres para un rango de fechas (ingreso inclusive, salida exclusiva) con tarifa por noche e importe total. Úsala antes de crear una reserva.",
            parameters: z.object({
                fechaIngreso: fecha("AAAA-MM-DD"),
                fechaSalida: fecha("AAAA-MM-DD, posterior al ingreso"),
                tipo: tipoHab.optional(),
            }),
            execute: async (a) =>
                out(await consultarDisponibilidad(a), (d) => ({
                    noches: d.numNoches,
                    ...cap(
                        d.habitaciones.map((h) => ({
                            id: h.id,
                            numero: h.numero,
                            tipo: h.tipo,
                            capacidad: h.capacidadMaxima,
                            tarifaNoche: h.tarifaBase,
                            importeTotal: h.importeTotal,
                        })),
                    ),
                })),
        }),
        defineTool({
            name: "listar_reservas",
            description:
                "Consulta reservas con filtros opcionales. Devuelve id, huésped, habitación, fechas, importe, pagado, saldo y estado.",
            parameters: z.object({
                q: z
                    .string()
                    .optional()
                    .describe("Huésped, documento o N° de habitación"),
                estado: z
                    .enum(["PENDIENTE", "CONFIRMADA", "CANCELADA", "CONCLUIDA"])
                    .optional(),
                desde: fecha("Ingreso desde AAAA-MM-DD").optional(),
                hasta: fecha("Ingreso hasta AAAA-MM-DD").optional(),
            }),
            execute: async (a) =>
                out(
                    await buscarReservas({
                        page: 1,
                        perPage: 15,
                        q: a.q ?? "",
                        estado: a.estado,
                        desde: a.desde,
                        hasta: a.hasta,
                    }),
                    (d) => ({
                        total: d.total,
                        ...cap(
                            d.items.map((r) => ({
                                id: r.id,
                                huesped: r.huespedNombre,
                                habitacion: r.habitacionNumero,
                                ingreso: r.fechaIngreso,
                                salida: r.fechaSalida,
                                noches: r.numNoches,
                                importe: r.importeTotal,
                                pagado: r.pagado,
                                saldo: r.saldoPendiente,
                                estado: r.estado,
                                checkIn: Boolean(r.checkIn),
                                checkOut: Boolean(r.checkOut),
                            })),
                            15,
                        ),
                    }),
                ),
        }),
        defineTool({
            name: "estado_habitaciones",
            description:
                "Estado actual de todas las habitaciones y el panel de disponibilidad (disponibles, reservadas, ocupadas, en mantenimiento).",
            parameters: z.object({}),
            execute: async () =>
                out(await listarHabitaciones({ q: "" }), (d) => ({
                    panel: d.panel,
                    habitaciones: d.items.map((h) => ({
                        id: h.id,
                        numero: h.numero,
                        tipo: h.tipo,
                        tarifa: h.tarifaBase,
                        estado: h.estado,
                    })),
                })),
        }),
        defineTool({
            name: "resumen_del_dia",
            description:
                "Indicadores en tiempo real: ocupación, entradas y salidas de hoy, ingresos, cuentas pendientes y próximas entradas.",
            parameters: z.object({}),
            execute: async () => out(await panelDeControl()),
        }),
        defineTool({
            name: "consultar_pagos_de_reserva",
            description:
                "Pagos registrados de una reserva (fecha, monto, modalidad, N° de operación).",
            parameters: z.object({
                reservaId: z.string().describe("Id de la reserva"),
            }),
            execute: async ({ reservaId }) =>
                out(
                    await consultarPagos({
                        page: 1,
                        perPage: 20,
                        q: "",
                        reservaId,
                    }),
                    (d) =>
                        cap(
                            d.items.map((p) => ({
                                id: p.id,
                                fecha: p.fecha,
                                monto: p.monto,
                                modalidad: p.modalidadPago,
                                operacion: p.numOperacion,
                                banco: p.entidadBancaria,
                                responsable: p.responsable,
                            })),
                        ),
                ),
        }),
        defineTool({
            name: "reporte_financiero",
            description:
                "Resumen financiero de un rango: total de ingresos, saldos pendientes, transacciones, desglose por modalidad y las cuentas con saldo.",
            parameters: z.object({
                desde: fecha("AAAA-MM-DD"),
                hasta: fecha("AAAA-MM-DD, >= desde"),
                estadoCuenta: z
                    .enum(["TODOS", "PAGADO", "PENDIENTE"])
                    .optional(),
            }),
            execute: async (a) =>
                out(
                    await generarReporteFinanciero({
                        desde: a.desde,
                        hasta: a.hasta,
                        estadoCuenta: a.estadoCuenta ?? "TODOS",
                    }),
                    (d) => ({
                        totalIngresos: d.totalIngresos,
                        totalPendientes: d.totalPendientes,
                        transacciones: d.totalTransacciones,
                        porModalidad: d.porModalidad,
                        sinResultados: d.sinResultados,
                        cuentasConSaldo: cap(
                            d.filas
                                .filter((f) => f.estadoCuenta === "PENDIENTE")
                                .map((f) => ({
                                    reserva: f.reservaId,
                                    huesped: f.huesped,
                                    habitacion: f.habitacion,
                                    saldo: f.saldoPendiente,
                                })),
                        ),
                    }),
                ),
        }),
        defineTool({
            name: "estadisticas_del_periodo",
            description:
                "Estadísticas operativas de un mes: ocupación %, ingresos, huéspedes y variación frente al mes anterior.",
            parameters: z.object({
                periodo: z
                    .string()
                    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
                    .describe(`Mes AAAA-MM (hoy es ${todayISO()})`),
            }),
            execute: async ({ periodo }) =>
                out(await consultarEstadisticas(periodo), (d) => ({
                    periodo: d.periodo,
                    sinDatos: d.sinDatos,
                    actual: d.actual,
                    anterior: d.anterior,
                    variacion: d.variacion,
                })),
        }),
    ];
}
