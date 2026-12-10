import { z } from "zod";

export const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
});

export const paginatedSchema = <T extends z.ZodTypeAny>(item: T) =>
    z.object({
        items: z.array(item),
        total: z.number().int().nonnegative(),
        page: z.number().int().min(1),
        perPage: z.number().int().min(1),
        pageCount: z.number().int().nonnegative(),
    });

export type Paginated<T> = {
    items: T[];
    total: number;
    page: number;
    perPage: number;
    pageCount: number;
};

export const idParamSchema = z.object({ id: z.string().min(1) });

/** ISO date `YYYY-MM-DD`. */
export const isoDateSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
    .refine(
        (v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)),
        "Fecha inválida",
    );

const DAY_MS = 86_400_000;
export const diffDays = (from: string, to: string) =>
    Math.round(
        (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
            DAY_MS,
    );
export const todayISO = () => new Date().toISOString().slice(0, 10);
