import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
    server: {
        DATABASE_URL: z.url(),
        BETTER_AUTH_SECRET: z.string().min(32),
        // Asistente de IA: ccapi (Claude Code como API compatible con Anthropic).
        // Sin CCAPI_API_KEY el chat queda desactivado y el resto del sistema funciona igual.
        CCAPI_BASE_URL: z.url().default("http://127.0.0.1:18787"),
        CCAPI_API_KEY: z.string().min(1).optional(),
        AI_MODEL: z.string().min(1).default("claude-sonnet-5-5"),
    },
    client: {
        NEXT_PUBLIC_APP_URL: z.url(),
    },
    runtimeEnv: {
        DATABASE_URL: process.env.DATABASE_URL,
        BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
        CCAPI_BASE_URL: process.env.CCAPI_BASE_URL,
        CCAPI_API_KEY: process.env.CCAPI_API_KEY,
        AI_MODEL: process.env.AI_MODEL,
        NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    },
    emptyStringAsUndefined: true,
    // CI builds and image builds have no secrets; the running app still validates.
    skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
});
