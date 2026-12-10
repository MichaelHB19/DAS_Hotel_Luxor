import "server-only";
import { env } from "@/config/env";

export const ServerConfig = {
    databaseURL: env.DATABASE_URL,
    baseUrl: env.NEXT_PUBLIC_APP_URL,
    betterAuthSecret: env.BETTER_AUTH_SECRET,
    ai: {
        baseURL: env.CCAPI_BASE_URL,
        apiKey: env.CCAPI_API_KEY,
        model: env.AI_MODEL,
        enabled: Boolean(env.CCAPI_API_KEY),
    },
    info: {
        name: "Luxor PMS API",
        version: "1.0.0",
        description: "API del Sistema de Control Interno del Hotel Luxor",
    },
    /** Single sanctioned read of the Node built-in. */
    isProduction: process.env.NODE_ENV === "production",
    isDevelopment: process.env.NODE_ENV === "development",
} as const;
