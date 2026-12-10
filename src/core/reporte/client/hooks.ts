import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type { reporteQuerySchema } from "@/core/reporte/domain/schemas";
import { useElysia } from "@/frontend/lib/eden";

type ReporteQuery = z.infer<typeof reporteQuerySchema>;

export const useReportes = () => {
    const api = useElysia();
    const panel = api.panel;
    const financiero = api.reportes.financiero;
    const estadisticas = api.estadisticas;
    const historicas = api.estadisticas.historicas;
    const queryClient = useQueryClient();

    /** Panel de control: se refresca solo cada 30 s. */
    const usePanel = () =>
        useQuery({ ...panel.get.queryOptions(), refetchInterval: 30_000 });

    /** Reporte financiero; solo consulta cuando hay filtros aplicados (botón Generar). */
    const useFinanciero = (query: ReporteQuery | null) =>
        useQuery({
            ...financiero.get.queryOptions({
                query: query ?? {
                    desde: "",
                    hasta: "",
                    estadoCuenta: "TODOS" as const,
                },
            }),
            enabled: query !== null,
        });

    const useEliminarReporte = () =>
        useMutation(
            financiero.delete.mutationOptions({
                onSuccess: () =>
                    queryClient.invalidateQueries({
                        queryKey: financiero.get.queryKey(),
                    }),
            }),
        );

    const useEstadisticas = (periodo: string) =>
        useQuery(estadisticas.get.queryOptions({ query: { periodo } }));

    const useHistoricas = () => useQuery(historicas.get.queryOptions());

    const invalidateEstadisticas = () => {
        queryClient.invalidateQueries({
            queryKey: estadisticas.get.queryKey(),
        });
        queryClient.invalidateQueries({ queryKey: historicas.get.queryKey() });
    };

    const useGenerarEstadisticas = () =>
        useMutation(
            estadisticas.post.mutationOptions({
                onSuccess: invalidateEstadisticas,
            }),
        );

    const useEliminarHistorico = () =>
        useMutation({
            mutationFn: (periodo: string) =>
                historicas({ periodo })
                    .delete.mutationOptions()
                    .mutationFn(undefined),
            onSuccess: invalidateEstadisticas,
        });

    return {
        usePanel,
        useFinanciero,
        useEliminarReporte,
        useEstadisticas,
        useHistoricas,
        useGenerarEstadisticas,
        useEliminarHistorico,
    };
};
