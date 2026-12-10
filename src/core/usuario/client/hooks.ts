import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type { bitacoraSearchSchema } from "@/core/usuario/domain/schemas";
import { useElysia } from "@/frontend/lib/eden";

export const useUsuarios = () => {
    const client = useElysia().usuarios;
    const bitacora = useElysia().bitacora;
    const queryClient = useQueryClient();
    const LIST_KEY = client.get.queryKey();
    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: LIST_KEY });
        queryClient.invalidateQueries({ queryKey: bitacora.get.queryKey() });
    };

    const useList = () => useQuery(client.get.queryOptions());

    const useCreate = () =>
        useMutation(client.post.mutationOptions({ onSuccess: invalidate }));

    /** El id viaja como variable: un mismo hook sirve a cualquier fila. */
    const useUpdate = () =>
        useMutation({
            mutationFn: ({
                id,
                ...body
            }: {
                id: string;
                rol?: "administrador" | "gerente";
                activo?: boolean;
            }) => client({ id }).put.mutationOptions().mutationFn(body),
            onSuccess: invalidate,
        });

    const useBitacora = (query: z.infer<typeof bitacoraSearchSchema>) =>
        useQuery({
            ...bitacora.get.queryOptions({ query }),
            placeholderData: (prev) => prev,
        });

    return { useList, useCreate, useUpdate, useBitacora };
};
