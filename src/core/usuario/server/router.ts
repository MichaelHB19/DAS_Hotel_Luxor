import { Elysia } from "elysia";
import { idParamSchema } from "@/core/common/pagination";
import {
    bitacoraSearchSchema,
    createUsuarioSchema,
    listaUsuariosSchema,
    paginatedBitacoraSchema,
    updateUsuarioSchema,
    usuarioSchema,
} from "@/core/usuario/domain/schemas";
import { authed } from "@/server/auth/middleware/authed";
import { can } from "@/server/auth/permissions";
import {
    AppErrors,
    createdResponseSchema,
    errorResponses,
    failure,
    respond,
    successResponseSchema,
} from "@/server/common/responses";
import {
    actualizarUsuario,
    consultarBitacora,
    crearUsuario,
    listarUsuarios,
} from "./service";

const tags = ["Usuarios y roles"];
const denied = () => failure(AppErrors.forbidden());

export const usuarioRouter = new Elysia()
    .use(authed)
    .get(
        "/usuarios",
        async ({ user }) =>
            can(user.role, "usuarios.gestionar")
                ? respond(await listarUsuarios(), 200)
                : denied(),
        {
            authed: true,
            response: {
                200: successResponseSchema(listaUsuariosSchema, "Usuarios"),
                ...errorResponses,
            },
            detail: { tags, summary: "Listar usuarios" },
        },
    )
    .post(
        "/usuarios",
        async ({ user, body, request }) =>
            can(user.role, "usuarios.gestionar")
                ? respond(await crearUsuario(user, body, request.headers), 201)
                : denied(),
        {
            authed: true,
            body: createUsuarioSchema,
            response: {
                201: createdResponseSchema(usuarioSchema, "Usuario"),
                ...errorResponses,
            },
            detail: { tags, summary: "Crear usuario con rol (crearUsuario)" },
        },
    )
    .put(
        "/usuarios/:id",
        async ({ user, params, body, request }) =>
            can(user.role, "usuarios.gestionar")
                ? respond(
                      await actualizarUsuario(
                          user,
                          params.id,
                          body,
                          request.headers,
                      ),
                      200,
                  )
                : denied(),
        {
            authed: true,
            params: idParamSchema,
            body: updateUsuarioSchema,
            response: {
                200: successResponseSchema(usuarioSchema, "Usuario"),
                ...errorResponses,
            },
            detail: { tags, summary: "Asignar rol / desactivar usuario" },
        },
    )
    .get(
        "/bitacora",
        async ({ user, query }) =>
            can(user.role, "bitacora.ver")
                ? respond(await consultarBitacora(query), 200)
                : denied(),
        {
            authed: true,
            query: bitacoraSearchSchema,
            response: {
                200: successResponseSchema(paginatedBitacoraSchema, "Bitacora"),
                ...errorResponses,
            },
            detail: { tags, summary: "Bitácora de auditoría" },
        },
    );
