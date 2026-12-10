import { Badge, type BadgeProps } from "@/frontend/components/arc/badge/badge";

type Variante = Pick<BadgeProps, "tone" | "color">;

const TONES: Record<string, Variante> = {
    // reservas
    PENDIENTE: { tone: "warning" },
    CONFIRMADA: { tone: "info" },
    CANCELADA: { tone: "neutral" },
    CONCLUIDA: { tone: "success" },
    // habitaciones
    DISPONIBLE: { tone: "success" },
    RESERVADA: { tone: "info" },
    OCUPADA: { tone: "danger" },
    MANTENIMIENTO: { color: "amber" },
    // cuentas
    PAGADO: { tone: "success" },
    FRECUENTE: { color: "violet" },
    OCASIONAL: { tone: "neutral" },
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
            {...(TONES[value] ?? { tone: "neutral" })}
            dot
            pill
            className={className}
        >
            {humanize(value)}
        </Badge>
    );
}
