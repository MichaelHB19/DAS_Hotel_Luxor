"use client";

import {
    BarChart3,
    BedDouble,
    CalendarCheck,
    CreditCard,
    FileBarChart,
    History,
    LayoutDashboard,
    ShieldCheck,
    Users,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/frontend/lib/utils";

export const GRUPOS = [
    {
        titulo: "Operación",
        items: [
            {
                href: "/panel",
                label: "Panel de control",
                icon: LayoutDashboard,
            },
            { href: "/reservas", label: "Reservas", icon: CalendarCheck },
            { href: "/habitaciones", label: "Habitaciones", icon: BedDouble },
            { href: "/huespedes", label: "Huéspedes", icon: Users },
        ],
    },
    {
        titulo: "Finanzas",
        items: [
            { href: "/pagos", label: "Pagos", icon: CreditCard },
            {
                href: "/reportes",
                label: "Reportes financieros",
                icon: FileBarChart,
            },
            { href: "/estadisticas", label: "Estadísticas", icon: BarChart3 },
        ],
    },
    {
        titulo: "Administración",
        items: [
            { href: "/historial", label: "Historial", icon: History },
            { href: "/usuarios", label: "Usuarios y roles", icon: ShieldCheck },
        ],
    },
] as const;

export function AppNav() {
    const pathname = usePathname();
    return (
        <nav className="flex flex-col gap-6 p-4" aria-label="Menú principal">
            {GRUPOS.map((g) => (
                <div key={g.titulo} className="flex flex-col gap-1">
                    <span className="px-3 pb-1 font-semibold text-[10px] text-muted-foreground uppercase tracking-[0.14em]">
                        {g.titulo}
                    </span>
                    {g.items.map(({ href, label, icon: Icon }) => {
                        const active =
                            pathname === href ||
                            pathname.startsWith(`${href}/`);
                        return (
                            <Link
                                key={href}
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={cn(
                                    "relative flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-sm transition-colors",
                                    active
                                        ? "text-primary-foreground"
                                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                                )}
                            >
                                {active && (
                                    <motion.span
                                        layoutId="nav-active"
                                        className="absolute inset-0 rounded-xl bg-primary shadow-[0_6px_16px_-6px_oklch(0.31_0.065_255/0.55)]"
                                        transition={{
                                            type: "spring",
                                            stiffness: 420,
                                            damping: 34,
                                        }}
                                    />
                                )}
                                <Icon className="relative size-4" />
                                <span className="relative truncate">
                                    {label}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            ))}
        </nav>
    );
}
