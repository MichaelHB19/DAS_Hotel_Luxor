import { Elysia } from "elysia";
import { z } from "zod";
import { idParamSchema } from "@/core/common/pagination";
import {
    historialSearchSchema,
    paginatedEstadiasSchema,
} from "@/core/historial/domain/schemas";
import { authed } from "@/server/auth/middleware/authed";
import {
    errorResponses,
    respond,
    successResponseSchema,
} from "@/server/common/responses";
import { consultarHistorial, editarEstadia, eliminarEstadia } from "./service";

const tags = ["Historial"];

export const historialRouter = new Elysia({ prefix: "/historial" })
    .use(authed)
    .get(
        "/",
        async ({ query }) => respond(await consultarHistorial(query), 200),
        {
            authed: true,
            query: historialSearchSchema,
            response: {
                200: successResponseSchema(
                    paginatedEstadiasSchema,
                    "Historial",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary: "Consultar historial de estadías (ESP-0021)",
            },
        },
    )
    .put("/:id", async () => respond(await editarEstadia(), 200), {
        authed: true,
        params: idParamSchema,
        response: {
            200: successResponseSchema(z.never(), "Never"),
            ...errorResponses,
        },
        detail: {
            tags,
            summary: "Editar estadía: siempre bloqueado (ESP-0022, AVI_0008)",
        },
    })
    .delete(
        "/:id",
        async ({ user, params }) =>
            respond(await eliminarEstadia(user, params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: {
                200: successResponseSchema(
                    z.object({ id: z.string() }),
                    "DeleteEstadia",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary: "Eliminar estadía vencida la retención (ESP-0023)",
            },
        },
    );
