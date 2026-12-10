import { createAnthropic } from "@ai-sdk/anthropic";
import {
    BuiltInAgent,
    CopilotRuntime,
    createCopilotRuntimeHandler,
} from "@copilotkit/runtime/v2";
import { ServerConfig } from "@/config/server-config";
import { asistenteInstrucciones } from "@/core/asistente/server/instrucciones";
import { herramientasDeConsulta } from "@/core/asistente/server/tools";
import { auth } from "@/server/auth/auth";

export const runtime = "nodejs";
// El stream del modelo puede tardar: no cortar la respuesta.
export const maxDuration = 120;

const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });

/**
 * Endpoint de CopilotKit (protocolo AG-UI). Solo se atiende a usuarios con sesión activa.
 * El modelo se sirve con ccapi (Claude Code como API compatible con Anthropic) alojado en
 * el servidor Oracle: la llave vive solo en el servidor y nunca llega al navegador.
 * El runtime se arma por petición para que las herramientas y el prompt conozcan al usuario.
 */
async function handle(req: Request) {
    if (!ServerConfig.ai.enabled || !ServerConfig.ai.apiKey) {
        return json(503, {
            code: "IA_NO_DISPONIBLE",
            reason: "IA_NO_DISPONIBLE",
        });
    }
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session || session.user.banned)
        return json(401, { code: "UNAUTHORIZED", status: 401 });

    const anthropic = createAnthropic({
        baseURL: `${ServerConfig.ai.baseURL}/v1`,
        apiKey: ServerConfig.ai.apiKey,
    });
    const agent = new BuiltInAgent({
        model: anthropic(ServerConfig.ai.model),
        prompt: asistenteInstrucciones(session.user.role ?? "administrador"),
        tools: herramientasDeConsulta(),
        maxSteps: 8,
        maxRetries: 1,
    });
    const handler = createCopilotRuntimeHandler({
        runtime: new CopilotRuntime({ agents: { default: agent } }),
        basePath: "/api/copilotkit",
    });
    return handler(req);
}

export {
    handle as GET,
    handle as POST,
    handle as PUT,
    handle as DELETE,
    handle as PATCH,
};
