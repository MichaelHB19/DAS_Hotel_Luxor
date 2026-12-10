"use client";

import {
    CopilotKitProvider,
    CopilotSidebar,
    useAgentContext,
} from "@copilotkit/react-core/v2";
import "@copilotkit/react-core/v2/styles.css";
import { usePathname } from "next/navigation";
import type { PropsWithChildren } from "react";
import { AssistantActions } from "./assistant-actions";

type Props = PropsWithChildren<{
    enabled: boolean;
    usuario: string;
    rol: string;
}>;

function ContextoDelUsuario({
    usuario,
    rol,
}: {
    usuario: string;
    rol: string;
}) {
    const pathname = usePathname();
    useAgentContext({
        description:
            "Usuario con sesión, su rol, la fecha de hoy y la pantalla del sistema que está viendo",
        value: {
            usuario,
            rol,
            hoy: new Date().toISOString().slice(0, 10),
            pantalla: pathname,
        },
    });
    return null;
}

/**
 * Chat de IA (CopilotKit v2) como panel lateral. Se apoya en /api/copilotkit, que habla con
 * ccapi (Claude Code como API Anthropic) en el servidor Oracle. Si la IA no está configurada
 * en el servidor, el sistema funciona igual, sin el panel.
 */
export function AssistantProvider({ children, enabled, usuario, rol }: Props) {
    if (!enabled) return <>{children}</>;
    return (
        <CopilotKitProvider
            runtimeUrl="/api/copilotkit"
            showDevConsole={false}
            enableInspector={false}
        >
            <ContextoDelUsuario usuario={usuario} rol={rol} />
            <AssistantActions />
            {children}
            <CopilotSidebar
                agentId="default"
                defaultOpen={false}
                labels={{
                    modalHeaderTitle: "Asistente Luxor",
                    welcomeMessageText:
                        "Hola, soy el asistente del Hotel Luxor. Puedo consultar disponibilidad, reservas, pagos y reportes, y registrar operaciones con tu aprobación. ¿En qué te ayudo?",
                    chatInputPlaceholder:
                        "Ej.: ¿Qué habitaciones dobles hay libres del 12 al 14?",
                }}
            />
        </CopilotKitProvider>
    );
}
