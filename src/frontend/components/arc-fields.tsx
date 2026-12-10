"use client";

import type { ComponentProps } from "react";
import { DatePicker } from "@/frontend/components/arc/date-picker/date-picker";
import { Select } from "@/frontend/components/arc/select/select";

/** "AAAA-MM-DD" → Date local (sin desfase horario). */
export function parseFecha(texto: string | undefined | null) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto ?? "");
    if (!m) return undefined;
    const fecha = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(fecha.getTime()) ? undefined : fecha;
}

/** Date local → "AAAA-MM-DD". */
export function formatFecha(fecha: Date | undefined) {
    if (!fecha) return "";
    const y = String(fecha.getFullYear()).padStart(4, "0");
    const m = String(fecha.getMonth() + 1).padStart(2, "0");
    const d = String(fecha.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

type FechaFieldProps = Omit<
    ComponentProps<typeof DatePicker>,
    "value" | "onChange" | "minDate" | "maxDate" | "locale" | "placeholder"
> & {
    /** Texto AAAA-MM-DD ("" si no hay fecha). */
    value: string;
    onValueChange: (valor: string) => void;
    /** AAAA-MM-DD */
    min?: string;
    /** AAAA-MM-DD */
    max?: string;
    placeholder?: string;
};

/** Selector de fecha (uiarc) que trabaja con texto AAAA-MM-DD. */
export function FechaField({
    value,
    onValueChange,
    min,
    max,
    placeholder = "Seleccionar fecha",
    ...props
}: FechaFieldProps) {
    return (
        <DatePicker
            {...props}
            locale="es-PE"
            placeholder={placeholder}
            value={parseFecha(value)}
            minDate={parseFecha(min)}
            maxDate={parseFecha(max)}
            onChange={(d) => onValueChange(formatFecha(d))}
        />
    );
}

const VACIO = "__vacio__";

type OpcionSelect = { value: string; label: string; disabled?: boolean };

type SelectFieldProps = Omit<
    ComponentProps<typeof Select>,
    "options" | "value" | "onValueChange"
> & {
    options: OpcionSelect[];
    value: string;
    onValueChange: (valor: string) => void;
};

/** Select (uiarc) que admite una opción con valor "" (p. ej. "Todas"). */
export function SelectField({
    options,
    value,
    onValueChange,
    ...props
}: SelectFieldProps) {
    return (
        <Select
            {...props}
            options={options.map((o) => ({
                ...o,
                value: o.value === "" ? VACIO : o.value,
            }))}
            value={value === "" ? VACIO : value}
            onValueChange={(v) => onValueChange(v === VACIO ? "" : v)}
        />
    );
}

const MESES = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
];

/** Selector de periodo mensual (uiarc Select ×2) que trabaja con texto AAAA-MM. */
export function PeriodoField({
    value,
    onValueChange,
}: {
    value: string;
    onValueChange: (valor: string) => void;
}) {
    const hoy = new Date().getFullYear();
    const [anio, mes] = /^(\d{4})-(\d{2})$/.test(value)
        ? value.split("-")
        : [String(hoy), "01"];
    const anios = Array.from({ length: 8 }, (_, i) => String(hoy - 6 + i));
    if (!anios.includes(anio)) anios.unshift(anio);
    return (
        <div className="flex gap-2">
            <SelectField
                label="Mes"
                value={mes}
                onValueChange={(m) => onValueChange(`${anio}-${m}`)}
                options={MESES.map((nombre, i) => ({
                    value: String(i + 1).padStart(2, "0"),
                    label: nombre,
                }))}
            />
            <SelectField
                label="Año"
                value={anio}
                onValueChange={(a) => onValueChange(`${a}-${mes}`)}
                options={anios.map((a) => ({ value: a, label: a }))}
            />
        </div>
    );
}
