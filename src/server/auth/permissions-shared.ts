export const ROLES = ["administrador", "gerente"] as const;
export type Rol = (typeof ROLES)[number];
