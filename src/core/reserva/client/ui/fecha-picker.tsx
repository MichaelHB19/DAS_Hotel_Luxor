"use client";

import { DatePicker } from "@/frontend/components/arc/date-picker/date-picker";

/** "AAAA-MM-DD" → Date local (sin desfase horario). */
export const isoToDate = (iso: string | undefined | null) => {
    if (!iso) return undefined;
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return undefined;
    return new Date(y, m - 1, d);
};

/** Date local → "AAAA-MM-DD" usando los componentes locales. */
export const dateToIso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Selector de fecha con valor de texto AAAA-MM-DD (vacío = sin fecha). */
export function FechaPicker({
    label,
    value,
    onChange,
    min,
    max,
    id,
    invalid,
    onBlur,
    disabled,
}: {
    label: string;
    value: string | undefined;
    onChange: (iso: string) => void;
    min?: string;
    max?: string;
    id?: string;
    invalid?: boolean;
    onBlur?: () => void;
    disabled?: boolean;
}) {
    return (
        <DatePicker
            id={id}
            label={label}
            locale="es-PE"
            placeholder="Seleccione una fecha"
            showToday
            value={isoToDate(value)}
            minDate={isoToDate(min)}
            maxDate={isoToDate(max)}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            onBlur={onBlur}
            onChange={(d) => onChange(d ? dateToIso(d) : "")}
        />
    );
}
