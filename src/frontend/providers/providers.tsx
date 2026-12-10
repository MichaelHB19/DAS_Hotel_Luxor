"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { type PropsWithChildren, useState } from "react";
import { authClient } from "@/frontend/auth/auth";
import { AuthProvider } from "@/frontend/components/auth/auth-provider";
import { Toaster } from "@/frontend/components/ui/sonner";
import { createApiClient, EdenProvider } from "@/frontend/lib/eden";
import { getQueryClient } from "@/frontend/lib/query-client";

export function Providers({ children }: PropsWithChildren) {
    const queryClient = getQueryClient();
    const router = useRouter();
    const [apiClient] = useState(() => createApiClient());

    return (
        <NuqsAdapter>
            <QueryClientProvider client={queryClient}>
                <EdenProvider client={apiClient} queryClient={queryClient}>
                    <AuthProvider
                        authClient={authClient}
                        redirectTo="/panel"
                        emailAndPassword={{
                            enabled: true,
                            forgotPassword: false,
                        }}
                        navigate={({ to, replace }) =>
                            replace ? router.replace(to) : router.push(to)
                        }
                        Link={Link}
                    >
                        {children}
                        <Toaster />
                    </AuthProvider>
                </EdenProvider>
            </QueryClientProvider>
        </NuqsAdapter>
    );
}
