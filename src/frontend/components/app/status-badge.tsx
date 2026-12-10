import { Badge } from "@/frontend/components/ui/badge";
import { cn } from "@/frontend/lib/utils";

const TONES: Record<string, string> = {
    // reservas
    PENDIENTE:
        "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
    CONFIRMADA:
        "bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-200",
    CANCELADA: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    CONCLUIDA:
        "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
    // habitaciones
    DISPONIBLE:
        "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
    RESERVADA:
        "bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-200",
    OCUPADA: "bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200",
    MANTENIMIENTO:
        "bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-200",
    // cuentas
    PAGADO: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
    FRECUENTE:
        "bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-200",
    OCASIONAL: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

const LABELS: Record<string, string> = {
    CARNE_EXTRANJERIA: "Carné de extranjería",
    PASAPORTE: "Pasaporte",
};

export const humanize = (v: string) =>
    LABELS[v] ?? v.charAt(0) + v.slice(1).toLowerCase().replaceAll("_", " ");

/** Etiqueta de estado con color (reserva, habitación, cuenta, categoría de huésped). */
export function StatusBadge({
    value,
    className,
}: {
    value: string;
    className?: string;
}) {
    return (
        <Badge
            variant="secondary"
            className={cn("border-0", TONES[value], className)}
        >
            {humanize(value)}
        </Badge>
    );
}
