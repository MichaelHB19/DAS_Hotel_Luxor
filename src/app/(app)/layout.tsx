import type { PropsWithChildren } from "react";
import { ServerConfig } from "@/config/server-config";
import { AssistantProvider } from "@/core/asistente/client/assistant-provider";
import { CommandBar } from "@/frontend/components/app/command-bar";
import { AppNav } from "@/frontend/components/app/nav";
import { UserMenu } from "@/frontend/components/app/user-menu";
import { requireAuth } from "@/server/auth/require-auth";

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
                        <div className="font-display text-lg">Hotel Luxor</div>
                        <div className="text-muted-foreground text-xs">
                            Sistema de Control Interno
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto">
                        <AppNav />
                    </div>
                </aside>
                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/80 px-4 py-3 sm:px-8 backdrop-blur">
                        <span className="font-medium md:hidden">
                            Hotel Luxor
                        </span>
                        <div className="ml-auto flex items-center gap-3">
                            <CommandBar />
                            <UserMenu
                                name={user.name}
                                role={user.role ?? "administrador"}
                            />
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
