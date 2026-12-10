import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PagoSearch } from "@/core/pago/domain/types";
import { useElysia } from "@/frontend/lib/eden";

export const usePagos = () => {
    const client = useElysia().pagos;
    const reservas = useElysia().reservas;
    const queryClient = useQueryClient();
    const LIST_KEY = client.get.queryKey();
    // Un pago cambia el saldo de la reserva: se refrescan ambas listas.
    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: LIST_KEY });
        queryClient.invalidateQueries({ queryKey: reservas.get.queryKey() });
    };

    const useList = (query: PagoSearch) =>
        useQuery(client.get.queryOptions({ query }));

    /** Autocompletado de reservas (el filtrado por saldo/estado se hace en el consumidor). */
    const useReservas = (q: string) =>
        useQuery({
            ...reservas.get.queryOptions({
                query: { q, page: 1, perPage: 20 },
            }),
            enabled: q.trim().length >= 2,
        });

    const useCreate = () =>
        useMutation(client.post.mutationOptions({ onSuccess: invalidate }));

    const useUpdate = (id: string) =>
        useMutation(
            client({ id }).put.mutationOptions({ onSuccess: invalidate }),
        );

    const useDelete = () =>
        useMutation({
            mutationFn: (id: string) =>
                client({ id }).delete.mutationOptions().mutationFn(undefined),
            onSuccess: invalidate,
        });

    return { useList, useReservas, useCreate, useUpdate, useDelete };
};
