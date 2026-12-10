import type { ComponentProps } from "react";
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
