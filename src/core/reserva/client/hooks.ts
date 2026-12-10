import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type { z } from "zod";
import type { disponibilidadQuerySchema } from "@/core/habitacion/domain/schemas";
import type { huespedSearchSchema } from "@/core/huesped/domain/schemas";
import type { pagoSearchSchema } from "@/core/pago/domain/schemas";
import type { reservaSearchSchema } from "@/core/reserva/domain/schemas";
import { useElysia } from "@/frontend/lib/eden";

type ReservaSearch = z.infer<typeof reservaSearchSchema>;
type DisponibilidadQuery = z.infer<typeof disponibilidadQuerySchema>;
type HuespedSearch = z.infer<typeof huespedSearchSchema>;
type PagoSearch = z.infer<typeof pagoSearchSchema>;

export const useReservas = () => {
    const api = useElysia();
    const client = api.reservas;
    const queryClient = useQueryClient();
    const LIST_KEY = client.get.queryKey();

    // Una reserva modifica además habitaciones (estado) y pagos (saldo).
    const invalidate = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: LIST_KEY }),
            queryClient.invalidateQueries({
                queryKey: api.habitaciones.get.queryKey(),
            }),
            queryClient.invalidateQueries({
                queryKey: api.pagos.get.queryKey(),
            }),
            queryClient.invalidateQueries({
                queryKey: client.disponibilidad.get.queryKey(),
            }),
        ]);
    };

    const useList = (query: ReservaSearch) =>
        useQuery({
            ...client.get.queryOptions({ query }),
            placeholderData: keepPreviousData,
        });

    const useDisponibilidad = (query: DisponibilidadQuery, enabled: boolean) =>
        useQuery({
            ...client.disponibilidad.get.queryOptions({ query }),
            enabled,
        });

    const useCreate = () =>
        useMutation(client.post.mutationOptions({ onSuccess: invalidate }));

    const useUpdate = (id: string) =>
        useMutation(
            client({ id }).put.mutationOptions({ onSuccess: invalidate }),
        );

    /** Las acciones de ciclo de vida reciben el id por invocación (una instancia por pantalla). */
    const useConfirmar = () =>
        useMutation({
            mutationFn: (id: string) =>
                client({ id })
                    .confirmar.post.mutationOptions()
                    .mutationFn(undefined),
            onSuccess: invalidate,
        });

    const useCancelar = () =>
        useMutation({
            mutationFn: ({
                id,
                confirmado,
            }: {
                id: string;
                confirmado: boolean;
            }) =>
                client({ id })
                    .cancelar.post.mutationOptions()
                    .mutationFn({ confirmado }),
            onSuccess: invalidate,
        });

    const useCheckIn = () =>
        useMutation({
            mutationFn: (id: string) =>
                client({ id })
                    ["check-in"].post.mutationOptions()
                    .mutationFn(undefined),
            onSuccess: invalidate,
        });

    const useCheckOut = () =>
        useMutation({
            mutationFn: ({
                id,
                observaciones,
            }: {
                id: string;
                observaciones?: string;
            }) =>
                client({ id })
                    ["check-out"].post.mutationOptions()
                    .mutationFn({ observaciones }),
            onSuccess: invalidate,
        });

    // --- Endpoints de otros dominios que el flujo de reservas necesita ---
    const useHuespedes = (query: HuespedSearch, enabled = true) =>
        useQuery({ ...api.huespedes.get.queryOptions({ query }), enabled });

    const useCreateHuesped = () =>
        useMutation(
            api.huespedes.post.mutationOptions({
                onSuccess: () =>
                    queryClient.invalidateQueries({
                        queryKey: api.huespedes.get.queryKey(),
                    }),
            }),
        );

    const usePagos = (query: PagoSearch, enabled = true) =>
        useQuery({ ...api.pagos.get.queryOptions({ query }), enabled });

    const useCreatePago = () =>
        useMutation(api.pagos.post.mutationOptions({ onSuccess: invalidate }));

    return {
        useList,
        useDisponibilidad,
        useCreate,
        useUpdate,
        useConfirmar,
        useCancelar,
        useCheckIn,
        useCheckOut,
        useHuespedes,
        useCreateHuesped,
        usePagos,
        useCreatePago,
    };
};
