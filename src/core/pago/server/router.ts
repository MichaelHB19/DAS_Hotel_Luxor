import { Elysia } from "elysia";
import { idParamSchema } from "@/core/common/pagination";
import {
    createPagoSchema,
    paginatedPagosSchema,
    pagoEliminadoSchema,
    pagoSchema,
    pagoSearchSchema,
    updatePagoSchema,
} from "@/core/pago/domain/schemas";
import { authed } from "@/server/auth/middleware/authed";
import {
    createdResponseSchema,
    errorResponses,
    respond,
    successResponseSchema,
} from "@/server/common/responses";
import {
    consultarPagos,
    editarPago,
    eliminarPago,
    registrarPago,
} from "./service";

const tags = ["Pagos"];

export const pagoRouter = new Elysia({ prefix: "/pagos" })
    .use(authed)
    .get("/", async ({ query }) => respond(await consultarPagos(query), 200), {
        authed: true,
        query: pagoSearchSchema,
        response: {
            200: successResponseSchema(paginatedPagosSchema, "Pagos"),
            ...errorResponses,
        },
        detail: { tags, summary: "Consultar pagos (ESP-0026)" },
    })
    .post(
        "/",
        async ({ user, body }) => respond(await registrarPago(user, body), 201),
        {
            authed: true,
            body: createPagoSchema,
            response: {
                201: createdResponseSchema(pagoSchema, "Pago"),
                ...errorResponses,
            },
            detail: { tags, summary: "Registrar pago (ESP-0025)" },
        },
    )
    .put(
        "/:id",
        async ({ user, params, body }) =>
            respond(await editarPago(user, params.id, body), 200),
        {
            authed: true,
            params: idParamSchema,
            body: updatePagoSchema,
            response: {
                200: successResponseSchema(pagoSchema, "Pago"),
                ...errorResponses,
            },
            detail: { tags, summary: "Editar pago con auditoría (ESP-0027)" },
        },
    )
    .delete(
        "/:id",
        async ({ user, params }) =>
            respond(await eliminarPago(user, params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: {
                200: successResponseSchema(
                    pagoEliminadoSchema,
                    "PagoEliminado",
                ),
                ...errorResponses,
            },
            detail: { tags, summary: "Eliminar pago (ESP-0028, ERR_0008)" },
        },
    );
