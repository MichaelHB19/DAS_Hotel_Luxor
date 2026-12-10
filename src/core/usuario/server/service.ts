import "server-only";
import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import type { z } from "zod";
import type { Paginated } from "@/core/common/pagination";
import type {
    bitacoraItemSchema,
    bitacoraSearchSchema,
    createUsuarioSchema,
    updateUsuarioSchema,
    usuarioSchema,
} from "@/core/usuario/domain/schemas";
import { auth } from "@/server/auth/auth";
import { isRol } from "@/server/auth/permissions";
import {
    type Actor,
    pgCode,
    registrarBitacora,
} from "@/server/common/bitacora";
import {
    AppErrors,
    type AsyncAppResult,
    err,
    ok,
} from "@/server/common/responses";
import { db } from "@/server/drizzle/db";
import { bitacora, user } from "@/server/drizzle/schemas";

type Usuario = z.infer<typeof usuarioSchema>;
type Create = z.infer<typeof createUsuarioSchema>;
type Update = z.infer<typeof updateUsuarioSchema>;

const toUsuario = (u: typeof user.$inferSelect): Usuario => ({
    id: u.id,
    name: u.name,
    email: u.email,
    rol: isRol(u.role) ? u.role : "administrador",
    activo: !u.banned,
    createdAt: u.createdAt.toISOString(),
});

export async function listarUsuarios(): AsyncAppResult<Usuario[]> {
    try {
        return ok(
            (await db.select().from(user).orderBy(user.name)).map(toUsuario),
        );
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

/** crearUsuario(): alta con rol, a través del plugin admin de Better Auth (hash incluido). */
export async function crearUsuario(
    actor: Actor,
    input: Create,
    headers: Headers,
): AsyncAppResult<Usuario> {
    try {
        const created = await auth.api.createUser({
            body: {
                email: input.email,
                password: input.password,
                name: input.name,
                role: input.rol,
            },
            headers,
        });
        await registrarBitacora(
            actor,
            "usuario.crear",
            "usuario",
            created.user.id,
            input.email,
        );
        const [row] = await db
            .select()
            .from(user)
            .where(eq(user.id, created.user.id));
        return ok(toUsuario(row));
    } catch (cause) {
        const msg = String(
            (cause as { message?: string })?.message ?? cause,
        ).toLowerCase();
        if (msg.includes("exist") || pgCode(cause) === "23505")
            return err(AppErrors.conflict({ targets: ["email"] }));
        return err(AppErrors.unexpected(cause));
    }
}

async function adminsActivos(exceptId?: string) {
    const [r] = await db
        .select({ n: count() })
        .from(user)
        .where(and(eq(user.role, "administrador"), eq(user.banned, false)));
    return Number(r.n) - (exceptId ? 0 : 0);
}

/** asignarRol() / desactivarUsuario(): sin tocar la propia cuenta y sin dejar el sistema sin Administrador. */
export async function actualizarUsuario(
    actor: Actor,
    id: string,
    input: Update,
    headers: Headers,
): AsyncAppResult<Usuario> {
    try {
        const [actual] = await db.select().from(user).where(eq(user.id, id));
        if (!actual) return err(AppErrors.notFound({ targets: ["id"] }));
        if (id === actor.id)
            return err(AppErrors.conflict({ reason: "USR_AUTOBAJA" }));
        const quitaAdmin =
            actual.role === "administrador" &&
            !actual.banned &&
            ((input.rol && input.rol !== "administrador") ||
                input.activo === false);
        if (quitaAdmin && (await adminsActivos()) <= 1)
            return err(AppErrors.conflict({ reason: "USR_ULTIMO_ADMIN" }));
        if (input.rol && input.rol !== actual.role) {
            await auth.api.setRole({
                body: { userId: id, role: input.rol },
                headers,
            });
            await registrarBitacora(
                actor,
                "usuario.rol",
                "usuario",
                id,
                input.rol,
            );
        }
        if (input.activo !== undefined && input.activo === !!actual.banned) {
            if (input.activo)
                await auth.api.unbanUser({ body: { userId: id }, headers });
            else
                await auth.api.banUser({
                    body: {
                        userId: id,
                        banReason: "Desactivado por administración",
                    },
                    headers,
                });
            await registrarBitacora(
                actor,
                input.activo ? "usuario.activar" : "usuario.desactivar",
                "usuario",
                id,
            );
        }
        const [row] = await db.select().from(user).where(eq(user.id, id));
        return ok(toUsuario(row));
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export async function consultarBitacora(
    p: z.infer<typeof bitacoraSearchSchema>,
): AsyncAppResult<Paginated<z.infer<typeof bitacoraItemSchema>>> {
    try {
        const term = p.q
            ? `%${p.q.replaceAll(/[%_\\]/g, (c) => `\\${c}`)}%`
            : "";
        const where = term
            ? or(
                  ilike(bitacora.accion, term),
                  ilike(bitacora.usuario, term),
                  ilike(bitacora.detalle, term),
              )
            : undefined;
        const rows = await db
            .select()
            .from(bitacora)
            .where(where)
            .orderBy(desc(bitacora.createdAt))
            .limit(p.perPage)
            .offset((p.page - 1) * p.perPage);
        const [{ total }] = await db
            .select({ total: count() })
            .from(bitacora)
            .where(where);
        return ok({
            items: rows.map((b) => ({
                id: b.id,
                usuario: b.usuario,
                accion: b.accion,
                entidad: b.entidad,
                entidadId: b.entidadId,
                detalle: b.detalle,
                createdAt: b.createdAt.toISOString(),
            })),
            total: Number(total),
            page: p.page,
            perPage: p.perPage,
            pageCount: Math.ceil(Number(total) / p.perPage),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}
