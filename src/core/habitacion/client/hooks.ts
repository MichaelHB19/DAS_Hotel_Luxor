import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type { habitacionSearchSchema } from "@/core/habitacion/domain/schemas";
import { useElysia } from "@/frontend/lib/eden";

type HabitacionSearch = z.infer<typeof habitacionSearchSchema>;

export const useHabitaciones = () => {
    const client = useElysia().habitaciones;
    const queryClient = useQueryClient();
    const LIST_KEY = client.get.queryKey();
    const invalidate = () =>
        queryClient.invalidateQueries({ queryKey: LIST_KEY });

    const useList = (query: HabitacionSearch) =>
        useQuery(client.get.queryOptions({ query }));

    const useCreate = () =>
        useMutation(client.post.mutationOptions({ onSuccess: invalidate }));

    const useUpdate = (id: string) =>
        useMutation(
            client({ id }).put.mutationOptions({ onSuccess: invalidate }),
        );

    /** id por invocación: una instancia sirve para cualquier fila. */
    const useCambiarEstado = () =>
        useMutation({
            mutationFn: ({
                id,
                estado,
            }: {
                id: string;
                estado: "DISPONIBLE" | "MANTENIMIENTO";
            }) =>
                client({ id })
                    .estado.put.mutationOptions()
                    .mutationFn({ estado }),
            onSuccess: invalidate,
        });

    const useDelete = () =>
        useMutation({
            mutationFn: (id: string) =>
                client({ id }).delete.mutationOptions().mutationFn(undefined),
            onSuccess: invalidate,
        });

    return { useList, useCreate, useUpdate, useCambiarEstado, useDelete };
};
