"use client";

import {
    CalendarPlus,
    CreditCard,
    type LucideIcon,
    Search,
    UserPlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { GRUPOS } from "@/frontend/components/app/nav";
import {
    type CommandItem,
    CommandPalette,
} from "@/frontend/components/arc/command-palette/command-palette";
import { Kbd } from "@/frontend/components/arc/kbd/kbd";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from "@/frontend/components/ui/dialog";

type NavItem = { href: string; label: string; icon: LucideIcon };

const ICON = "size-4";

const ACCIONES: { href: string; label: string; icon: ReactNode }[] = [
    {
        href: "/reservas",
        label: "Nueva reserva",
        icon: <CalendarPlus className={ICON} />,
    },
    {
        href: "/huespedes",
        label: "Nuevo huésped",
        icon: <UserPlus className={ICON} />,
    },
    {
        href: "/pagos",
        label: "Registrar pago",
        icon: <CreditCard className={ICON} />,
    },
];

const PANTALLAS = GRUPOS.flatMap((g) => [...g.items] as NavItem[]);

const ITEMS: CommandItem[] = [
    ...PANTALLAS.map(
        ({ href, label, icon: Icon }): CommandItem => ({
            id: `ir:${href}`,
            label,
            group: "Ir a",
            icon: <Icon className={ICON} />,
        }),
    ),
    ...ACCIONES.map(
        (a): CommandItem => ({
            id: `accion:${a.label}`,
            label: a.label,
            group: "Acciones rápidas",
            icon: a.icon,
        }),
    ),
];

const DESTINOS = new Map<string, string>([
    ...PANTALLAS.map((i) => [`ir:${i.href}`, i.href] as [string, string]),
    ...ACCIONES.map((a) => [`accion:${a.label}`, a.href] as [string, string]),
]);

/** Botón de cabecera + paleta de comandos global (⌘K / Ctrl+K). */
export function CommandBar() {
    const router = useRouter();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setOpen((v) => !v);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const onSelect = useCallback(
        (item: CommandItem) => {
            const href = DESTINOS.get(item.id);
            setOpen(false);
            if (href) router.push(href);
        },
        [router],
    );

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex items-center gap-2 rounded-xl border bg-card px-3 py-1.5 text-muted-foreground text-sm shadow-soft transition-colors hover:text-foreground"
            >
                <Search className="size-4" />
                <span className="hidden sm:inline">Buscar o ir a…</span>
                <Kbd keys="mod+k" size="sm" className="hidden sm:inline-flex" />
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    showCloseButton={false}
                    className="top-[20%] max-w-xl translate-y-0 gap-0 border-0 bg-transparent p-0 shadow-none sm:max-w-xl"
                >
                    <DialogTitle className="sr-only">
                        Paleta de comandos
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        Busca una pantalla o acción rápida.
                    </DialogDescription>
                    <CommandPalette
                        items={ITEMS}
                        placeholder="Buscar pantallas y acciones…"
                        label="Paleta de comandos"
                        autoFocus
                        onSelect={onSelect}
                        onClose={() => setOpen(false)}
                    />
                </DialogContent>
            </Dialog>
        </>
    );
}
