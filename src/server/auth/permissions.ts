import "server-only";
import { AppErrors, type AppResult, err, ok } from "@/server/common/responses";

/**
 * Roles del SCI (ACT-0001 Gerente, ACT-0002 Administrador). El Gerente hereda
 * las capacidades del Administrador (Vista Lógica, descomposición funcional),
 * con una excepción: no puede eliminar reportes financieros (ILA-0024/ESP-0012,
 * ERR_0005 "Eliminación no autorizada").
 */
import { ROLES, type Rol } from "./permissions-shared";

export { ROLES, type Rol };

export type Permiso =
    | "reportes.eliminar"
    | "estadisticas.eliminar"
    | "usuarios.gestionar"
    | "bitacora.ver";

const SOLO_ADMINISTRADOR: ReadonlySet<Permiso> = new Set(["reportes.eliminar"]);

export const isRol = (v: unknown): v is Rol =>
    typeof v === "string" && (ROLES as readonly string[]).includes(v);

export function can(rol: string | null | undefined, permiso: Permiso): boolean {
    if (!isRol(rol)) return false;
    if (SOLO_ADMINISTRADOR.has(permiso)) return rol === "administrador";
    return true;
}

export function requirePermiso(
    rol: string | null | undefined,
    permiso: Permiso,
): AppResult<true> {
    return can(rol, permiso) ? ok(true) : err(AppErrors.forbidden());
}
