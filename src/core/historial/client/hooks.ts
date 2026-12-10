import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type { historialSearchSchema } from "@/core/historial/domain/schemas";
import { useElysia } from "@/frontend/lib/eden";

export const useHistorial = () => {
    const client = useElysia().historial;
    const queryClient = useQueryClient();
    const LIST_KEY = client.get.queryKey();

    const useList = (query: z.infer<typeof historialSearchSchema>) =>
        useQuery(client.get.queryOptions({ query }));

    const useDelete = () =>
        useMutation({
            mutationFn: (id: string) =>
                client({ id }).delete.mutationOptions().mutationFn(undefined),
            onSuccess: () =>
                queryClient.invalidateQueries({ queryKey: LIST_KEY }),
        });

    return { useList, useDelete };
};
