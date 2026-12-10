"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/frontend/auth/auth";
import { Avatar } from "@/frontend/components/arc/avatar/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/frontend/components/motion/dropdown-menu";

export function UserMenu({ name, role }: { name: string; role: string }) {
    const router = useRouter();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger>
                <button
                    type="button"
                    aria-label="Menú de usuario"
                    className="flex items-center gap-2 rounded-full p-0.5 pr-3 transition-colors hover:bg-accent"
                >
                    <Avatar name={name} size="sm" />
                    <span className="hidden text-left leading-tight sm:block">
                        <span className="block font-medium text-foreground text-sm">
                            {name}
                        </span>
                        <span className="block text-muted-foreground text-xs capitalize">
                            {role}
                        </span>
                    </span>
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                    {name} · <span className="capitalize">{role}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    tone="destructive"
                    onSelect={async () => {
                        await authClient.signOut();
                        router.push("/auth/sign-in");
                    }}
                >
                    <LogOut className="mr-2 inline size-4" />
                    Cerrar sesión
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
