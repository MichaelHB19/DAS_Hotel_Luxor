import { Elysia } from "elysia";
import { z } from "zod";
import {
    estadisticasSchema,
    panelSchema,
    periodoSchema,
    registroHistoricoSchema,
    reporteFinancieroSchema,
    reporteQuerySchema,
} from "@/core/reporte/domain/schemas";
import { authed } from "@/server/auth/middleware/authed";
import {
    errorResponses,
    failure,
    respond,
    successResponseSchema,
} from "@/server/common/responses";
import {
    consultarEstadisticas,
    eliminarRegistroHistorico,
    eliminarReporte,
    exportarReporteCsv,
    generarEstadisticas,
    generarReporteFinanciero,
    listarRegistrosHistoricos,
    panelDeControl,
} from "./service";

const tags = ["Reportes y estadísticas"];
const actor = (u: { id: string; name: string; role?: string | null }) => ({
    id: u.id,
    name: u.name,
    role: u.role,
});

export const reporteRouter = new Elysia()
    .use(authed)
    .get("/panel", async () => respond(await panelDeControl(), 200), {
        authed: true,
        response: {
            200: successResponseSchema(panelSchema, "Panel"),
            ...errorResponses,
        },
        detail: {
            tags,
            summary: "Panel de control (WIR_0002): indicadores en tiempo real",
        },
    })
    .get(
        "/reportes/financiero",
        async ({ query }) =>
            respond(await generarReporteFinanciero(query), 200),
        {
            authed: true,
            query: reporteQuerySchema,
            response: {
                200: successResponseSchema(
                    reporteFinancieroSchema,
                    "ReporteFinanciero",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary: "Generar/consultar reporte financiero (ESP-0009/0010)",
            },
        },
    )
    .get(
        "/reportes/financiero/exportar",
        async ({ user, query }) => {
            const r = await exportarReporteCsv(actor(user), query);
            if (!r.ok) return failure(r.error);
            return new Response(r.data, {
                headers: {
                    "content-type": "text/csv; charset=utf-8",
                    "content-disposition": `attachment; filename="reporte-financiero-${query.desde}_${query.hasta}.csv"`,
                },
            });
        },
        {
            authed: true,
            query: reporteQuerySchema,
            detail: {
                tags,
                summary: "Exportar reporte financiero a CSV (ESP-0011)",
            },
        },
    )
    .delete(
        "/reportes/financiero",
        async ({ user, query }) =>
            respond(await eliminarReporte(actor(user), query), 200),
        {
            authed: true,
            query: reporteQuerySchema,
            response: {
                200: successResponseSchema(
                    z.object({ eliminado: z.literal(true) }),
                    "ReporteEliminado",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary:
                    "Eliminar reporte financiero: solo Administrador (ESP-0012, ERR_0005)",
            },
        },
    )
    .get(
        "/estadisticas",
        async ({ query }) =>
            respond(await consultarEstadisticas(query.periodo), 200),
        {
            authed: true,
            query: z.object({ periodo: periodoSchema }),
            response: {
                200: successResponseSchema(estadisticasSchema, "Estadisticas"),
                ...errorResponses,
            },
            detail: {
                tags,
                summary: "Estadísticas operativas por periodo (ESP-0014)",
            },
        },
    )
    .post(
        "/estadisticas",
        async ({ user, body }) =>
            respond(await generarEstadisticas(actor(user), body.periodo), 201),
        {
            authed: true,
            body: z.object({ periodo: periodoSchema }),
            response: {
                201: successResponseSchema(
                    registroHistoricoSchema,
                    "RegistroHistorico",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary:
                    "Generar y registrar estadísticas del periodo (ESP-0013)",
            },
        },
    )
    .get(
        "/estadisticas/historicas",
        async () => respond(await listarRegistrosHistoricos(), 200),
        {
            authed: true,
            response: {
                200: successResponseSchema(
                    z.array(registroHistoricoSchema),
                    "RegistrosHistoricos",
                ),
                ...errorResponses,
            },
            detail: { tags, summary: "Registros estadísticos históricos" },
        },
    )
    .delete(
        "/estadisticas/historicas/:periodo",
        async ({ user, params }) =>
            respond(
                await eliminarRegistroHistorico(actor(user), params.periodo),
                200,
            ),
        {
            authed: true,
            params: z.object({ periodo: periodoSchema }),
            response: {
                200: successResponseSchema(
                    z.object({ periodo: z.string() }),
                    "RegistroEliminado",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary: "Eliminar registros históricos del periodo (ESP-0016)",
            },
        },
    );
