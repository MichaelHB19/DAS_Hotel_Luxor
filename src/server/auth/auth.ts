import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { getLogger } from "@logtape/logtape";
import { APIError, betterAuth } from "better-auth";
import { admin, openAPI } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { headers } from "next/headers";
import { cache } from "react";
import { ServerConfig } from "@/config/server-config";
import { db } from "@/server/drizzle/db";
import * as authSchema from "@/server/drizzle/schemas/auth-schema";

const logger = getLogger(["server", "auth"]);

export const auth = betterAuth({
    baseURL: ServerConfig.baseUrl,
    basePath: "/api/v1/auth",
    secret: ServerConfig.betterAuthSecret,
    session: { freshAge: 0 },
    emailAndPassword: {
        enabled: true,
        requireEmailVerification: false,
        // Sin registro público: el hotel es de uso interno. Las cuentas las
        // crea un Administrador/Gerente desde el módulo Usuarios y Roles.
        disableSignUp: true,
        minPasswordLength: 8,
    },
    plugins: [
        admin({
            defaultRole: "administrador",
            adminRoles: ["administrador", "gerente"],
            roles: { administrador: adminAc, gerente: adminAc, user: userAc },
        }),
        openAPI({ disableDefaultReference: !ServerConfig.isDevelopment }),
    ],
    database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
});

/**
 * React cache()-wrapped session read for server components / guards.
 * Swallows errors → null so callers can treat it as a null-tolerant read.
 */
export const authenticate = cache(async () => {
    try {
        const session = await auth.api.getSession({ headers: await headers() });
        return session
            ? { user: session.user, session: session.session }
            : null;
    } catch (e) {
        if (e instanceof APIError) {
            logger.warn("Auth API error: {error}", { error: e });
            return null;
        }
        logger.error("Authentication error: {error}", { error: e });
        return null;
    }
});
