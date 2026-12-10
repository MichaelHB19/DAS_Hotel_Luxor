import { Elysia } from "elysia";
import { z } from "zod";
import { idParamSchema } from "@/core/common/pagination";
import {
    createHuespedSchema,
    historialHuespedSchema,
    huespedSchema,
    huespedSearchSchema,
    paginatedHuespedesSchema,
    updateHuespedSchema,
} from "@/core/huesped/domain/schemas";
import { authed } from "@/server/auth/middleware/authed";
import {
    createdResponseSchema,
    errorResponses,
    respond,
    successResponseSchema,
} from "@/server/common/responses";
import {
    buscarHuespedes,
    editarHuesped,
    eliminarHuesped,
    historialDeHuesped,
    obtenerHuesped,
    registrarHuesped,
} from "./service";

const tags = ["Huéspedes"];

export const huespedRouter = new Elysia({ prefix: "/huespedes" })
    .use(authed)
    .get("/", async ({ query }) => respond(await buscarHuespedes(query), 200), {
        authed: true,
        query: huespedSearchSchema,
        response: {
            200: successResponseSchema(paginatedHuespedesSchema, "Huespedes"),
            ...errorResponses,
        },
        detail: { tags, summary: "Buscar huéspedes (apellidos asc)" },
    })
    .post(
        "/",
        async ({ user, body }) =>
            respond(await registrarHuesped(user, body), 201),
        {
            authed: true,
            body: createHuespedSchema,
            response: {
                201: createdResponseSchema(huespedSchema, "Huesped"),
                ...errorResponses,
            },
            detail: { tags, summary: "Registrar huésped (ESP-0017)" },
        },
    )
    .get(
        "/:id",
        async ({ params }) => respond(await obtenerHuesped(params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: {
                200: successResponseSchema(huespedSchema, "Huesped"),
                ...errorResponses,
            },
            detail: { tags, summary: "Consultar huésped (ESP-0018)" },
        },
    )
    .put(
        "/:id",
        async ({ user, params, body }) =>
            respond(await editarHuesped(user, params.id, body), 200),
        {
            authed: true,
            params: idParamSchema,
            body: updateHuespedSchema,
            response: {
                200: successResponseSchema(huespedSchema, "Huesped"),
                ...errorResponses,
            },
            detail: { tags, summary: "Editar huésped (ESP-0019)" },
        },
    )
    .delete(
        "/:id",
        async ({ user, params }) =>
            respond(await eliminarHuesped(user, params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: {
                200: successResponseSchema(
                    z.object({ id: z.string() }),
                    "DeleteHuesped",
                ),
                ...errorResponses,
            },
            detail: { tags, summary: "Eliminar huésped (ESP-0020)" },
        },
    )
    .get(
        "/:id/historial",
        async ({ params }) => respond(await historialDeHuesped(params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: {
                200: successResponseSchema(
                    historialHuespedSchema,
                    "HistorialHuesped",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary: "Historial de estadías del huésped (ESP-0021)",
            },
        },
    );
