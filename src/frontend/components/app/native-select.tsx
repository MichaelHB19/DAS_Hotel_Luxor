import type { ComponentProps } from "react";
import { Select } from "@/frontend/components/arc/select/select";
import { cn } from "@/frontend/lib/utils";

/** <select> nativo con el estilo de los inputs (accesible y simple para formularios). */
export function NativeSelect({
    className,
    ...props
}: ComponentProps<"select">) {
    return (
        <select
            className={cn(
                "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
                className,
            )}
            {...props}
        />
    );
}

const VACIO = "__vacio__";

export type AppSelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
};

/**
 * Select animado (uiarc) con API de texto plano: `value` "" significa "sin selección".
 * Si se indica `emptyLabel`, se añade una opción inicial que representa el valor "".
 */
export function AppSelect({
    label,
    value,
    onValueChange,
    options,
    emptyLabel,
    placeholder = "Seleccione una opción",
    ...rest
}: {
    label: string;
    value: string;
    onValueChange: (value: string) => void;
    options: AppSelectOption[];
    emptyLabel?: string;
    placeholder?: string;
    id?: string;
    className?: string;
    disabled?: boolean;
    description?: string;
}) {
    const all = emptyLabel
        ? [{ value: VACIO, label: emptyLabel }, ...options]
        : options;
    return (
        <Select
            {...rest}
            label={label}
            placeholder={placeholder}
            options={all}
            value={value === "" && emptyLabel ? VACIO : value}
            onValueChange={(v) => onValueChange(v === VACIO ? "" : v)}
        />
    );
}
