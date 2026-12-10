import type { ReactNode } from "react";
import { Breadcrumb } from "@/frontend/components/ui/breadcrumb";

/** Cabecera de página: migas de pan, título, descripción y acciones a la derecha. */
export function PageHeader({
    title,
    description,
    actions,
    hideBreadcrumb = false,
    breadcrumbLabel,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
    /** Oculta las migas de pan "Inicio › título". */
    hideBreadcrumb?: boolean;
    /** Texto de la miga final si debe diferir del título. */
    breadcrumbLabel?: string;
}) {
    return (
        <div className="mb-8 space-y-3">
            {!hideBreadcrumb && (
                <Breadcrumb
                    aria-label="Ruta de navegación"
                    className="text-muted-foreground text-sm"
                    items={[
                        { label: "Inicio", href: "/panel" },
                        { label: breadcrumbLabel ?? title },
                    ]}
                />
            )}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="font-semibold text-2xl tracking-tight">
                        {title}
                    </h1>
                    {description && (
                        <p className="mt-1 text-muted-foreground text-sm">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions}
                    </div>
                )}
            </div>
        </div>
    );
}
