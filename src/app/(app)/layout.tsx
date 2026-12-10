import type { PropsWithChildren } from "react";
import { ServerConfig } from "@/config/server-config";
import { AssistantProvider } from "@/core/asistente/client/assistant-provider";
import { AppNav } from "@/frontend/components/app/nav";
import { requireAuth } from "@/server/auth/require-auth";
import { SignOutButton } from "./sign-out-button";

export default async function AppLayout({ children }: PropsWithChildren) {
    const { user } = await requireAuth();
    return (
        <AssistantProvider
            enabled={ServerConfig.ai.enabled}
            usuario={user.name}
            rol={user.role ?? "administrador"}
        >
            <div className="flex min-h-svh">
                <aside className="sticky top-0 hidden h-svh w-72 shrink-0 flex-col border-r bg-card/80 backdrop-blur md:flex">
                    <div className="border-b px-5 py-4">
                        <div className="font-semibold">Hotel Luxor</div>
                        <div className="text-muted-foreground text-xs">
                            Sistema de Control Interno
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto">
                        <AppNav />
                    </div>
                </aside>
                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/80 px-8 py-3 backdrop-blur">
                        <span className="font-medium md:hidden">
                            Hotel Luxor
                        </span>
                        <div className="ml-auto flex items-center gap-3 text-muted-foreground text-sm">
                            <span>
                                {user.name} ·{" "}
                                <span className="capitalize">{user.role}</span>
                            </span>
                            <SignOutButton />
                        </div>
                    </header>
                    <main className="mx-auto w-full max-w-7xl flex-1 p-8">
                        {children}
                    </main>
                </div>
            </div>
        </AssistantProvider>
    );
}
