import { viewPaths } from "@better-auth-ui/core";
import { notFound } from "next/navigation";
import { Auth } from "@/frontend/components/auth/auth";

// Auth views read live session/query state via `useAuth()`, so this route
// can't be statically prerendered.
export const dynamic = "force-dynamic";

export default async function AuthPage({
    params,
}: {
    params: Promise<{ path: string }>;
}) {
    const { path } = await params;
    // Solo inicio de sesión: no hay registro público ni recuperación por correo.
    if (path !== viewPaths.auth.signIn) {
        notFound();
    }

    return (
        <main className="grid min-h-svh lg:grid-cols-2">
            <section className="relative hidden overflow-hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
                <div
                    aria-hidden
                    className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-gold/25 blur-3xl"
                />
                <div
                    aria-hidden
                    className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-white/10 blur-3xl"
                />
                <div className="relative flex items-center gap-3">
                    <div className="grid size-11 place-items-center rounded-xl bg-white/10 font-display text-gold text-xl ring-1 ring-white/20">
                        L
                    </div>
                    <span className="font-display text-xl">Hotel Luxor</span>
                </div>
                <div className="relative max-w-md space-y-4">
                    <h1 className="font-display text-4xl leading-tight">
                        Todo el hotel, en un solo lugar.
                    </h1>
                    <p className="text-primary-foreground/75">
                        Reservas, check-in y check-out, habitaciones, pagos y
                        reportes del Sistema de Control Interno, con un
                        asistente de IA que consulta y registra contigo.
                    </p>
                </div>
                <p className="relative text-primary-foreground/60 text-xs">
                    Arequipa · Uso interno
                </p>
            </section>
            <section className="flex items-center justify-center p-6">
                <div className="w-full max-w-sm">
                    <Auth path={path} />
                </div>
            </section>
        </main>
    );
}
