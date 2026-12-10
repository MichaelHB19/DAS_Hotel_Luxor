import { z } from "zod";
import {
    paginatedSchema,
    paginationQuerySchema,
} from "@/core/common/pagination";
import { ROLES } from "@/server/auth/permissions-shared";

export const rolSchema = z.enum(ROLES);

export const usuarioSchema = z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    rol: rolSchema,
    activo: z.boolean(),
    createdAt: z.string(),
});

export const createUsuarioSchema = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.email(),
    password: z.string().min(8, "Mínimo 8 caracteres").max(128),
    rol: rolSchema,
});

export const updateUsuarioSchema = z.object({
    rol: rolSchema.optional(),
    activo: z.boolean().optional(),
});

export const bitacoraSearchSchema = paginationQuerySchema.extend({
    q: z.string().trim().default(""),
});
export const bitacoraItemSchema = z.object({
    id: z.string(),
    usuario: z.string(),
    accion: z.string(),
    entidad: z.string().nullable(),
    entidadId: z.string().nullable(),
    detalle: z.string().nullable(),
    createdAt: z.string(),
});
export const paginatedBitacoraSchema = paginatedSchema(bitacoraItemSchema);
export const listaUsuariosSchema = z.array(usuarioSchema);
