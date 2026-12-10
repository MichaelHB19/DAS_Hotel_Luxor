import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { HuespedSearch } from "@/core/huesped/domain/types";
import { useElysia } from "@/frontend/lib/eden";

export const useHuespedes = () => {
    const client = useElysia().huespedes;
    const queryClient = useQueryClient();
    const LIST_KEY = client.get.queryKey();
    const invalidate = () =>
        queryClient.invalidateQueries({ queryKey: LIST_KEY });

    const useList = (query: HuespedSearch) =>
        useQuery(client.get.queryOptions(query));

    const useHistorial = (id: string) =>
        useQuery(client({ id }).historial.get.queryOptions());

    /** Consulta puntual (verificar documento): devuelve los huéspedes que coinciden. */
    const useVerificar = () =>
        useMutation({
            mutationFn: async (q: string) => {
                const res = await queryClient.fetchQuery({
                    ...client.get.queryOptions({
                        q,
                        page: 1,
                        perPage: 5,
                        nacionalidad: "",
                    }),
                    staleTime: 0,
                });
                return res.response?.items ?? [];
            },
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

    return {
        useList,
        useHistorial,
        useVerificar,
        useCreate,
        useUpdate,
        useDelete,
    };
};
