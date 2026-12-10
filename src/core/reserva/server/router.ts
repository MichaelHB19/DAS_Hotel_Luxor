import { Elysia } from "elysia";
import { z } from "zod";
import { idParamSchema } from "@/core/common/pagination";
import { disponibilidadQuerySchema } from "@/core/habitacion/domain/schemas";
import {
    cancelarReservaSchema,
    createReservaSchema,
    disponibilidadSchema,
    paginatedReservasSchema,
    reservaSchema,
    reservaSearchSchema,
    updateReservaSchema,
} from "@/core/reserva/domain/schemas";
import { authed } from "@/server/auth/middleware/authed";
import {
    createdResponseSchema,
    errorResponses,
    respond,
    successResponseSchema,
} from "@/server/common/responses";
import { registrarCheckIn, registrarCheckOut } from "./estancia-service";
import {
    buscarReservas,
    cancelarReserva,
    confirmarReserva,
    consultarDisponibilidad,
    crearReserva,
    editarReserva,
    obtenerReserva,
} from "./service";

const tags = ["Reservas"];
const ok = (name: string) => ({
    200: successResponseSchema(reservaSchema, name),
    ...errorResponses,
});

export const reservaRouter = new Elysia({ prefix: "/reservas" })
    .use(authed)
    .get("/", async ({ query }) => respond(await buscarReservas(query), 200), {
        authed: true,
        query: reservaSearchSchema,
        response: {
            200: successResponseSchema(paginatedReservasSchema, "Reservas"),
            ...errorResponses,
        },
        detail: { tags, summary: "Consultar reservas (ESP-0001)" },
    })
    .get(
        "/disponibilidad",
        async ({ query }) => respond(await consultarDisponibilidad(query), 200),
        {
            authed: true,
            query: disponibilidadQuerySchema,
            response: {
                200: successResponseSchema(
                    disponibilidadSchema,
                    "Disponibilidad",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary: "Habitaciones libres en un rango de fechas",
            },
        },
    )
    .post(
        "/",
        async ({ user, body }) => respond(await crearReserva(user, body), 201),
        {
            authed: true,
            body: createReservaSchema,
            response: {
                201: createdResponseSchema(reservaSchema, "Reserva"),
                ...errorResponses,
            },
            detail: { tags, summary: "Registrar reserva (ESP-0002)" },
        },
    )
    .get(
        "/:id",
        async ({ params }) => respond(await obtenerReserva(params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: ok("Reserva"),
            detail: { tags, summary: "Detalle de reserva" },
        },
    )
    .put(
        "/:id",
        async ({ user, params, body }) =>
            respond(await editarReserva(user, params.id, body), 200),
        {
            authed: true,
            params: idParamSchema,
            body: updateReservaSchema,
            response: ok("Reserva"),
            detail: { tags, summary: "Editar reserva (ESP-0003)" },
        },
    )
    .post(
        "/:id/confirmar",
        async ({ user, params }) =>
            respond(await confirmarReserva(user, params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: ok("Reserva"),
            detail: { tags, summary: "Confirmar reserva" },
        },
    )
    .post(
        "/:id/cancelar",
        async ({ user, params, body }) =>
            respond(
                await cancelarReserva(user, params.id, body.confirmado),
                200,
            ),
        {
            authed: true,
            params: idParamSchema,
            body: cancelarReservaSchema,
            response: ok("Reserva"),
            detail: { tags, summary: "Cancelar reserva (ESP-0004)" },
        },
    )
    .post(
        "/:id/check-in",
        async ({ user, params }) =>
            respond(await registrarCheckIn(user, params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: ok("Reserva"),
            detail: { tags, summary: "Registrar check-in (WIR_0016)" },
        },
    )
    .post(
        "/:id/check-out",
        async ({ user, params, body }) =>
            respond(
                await registrarCheckOut(user, params.id, body.observaciones),
                200,
            ),
        {
            authed: true,
            params: idParamSchema,
            body: z.object({
                observaciones: z.string().trim().max(500).optional(),
            }),
            response: ok("Reserva"),
            detail: {
                tags,
                summary:
                    "Registrar check-out (WIR_0017) y estadía en el historial",
            },
        },
    );
