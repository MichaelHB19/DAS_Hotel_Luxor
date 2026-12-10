import { Elysia } from "elysia";
import { z } from "zod";
import { idParamSchema } from "@/core/common/pagination";
import {
    createHabitacionSchema,
    estadoHabitacionSchema,
    habitacionSchema,
    habitacionSearchSchema,
    listaHabitacionesSchema,
    updateHabitacionSchema,
} from "@/core/habitacion/domain/schemas";
import { authed } from "@/server/auth/middleware/authed";
import {
    createdResponseSchema,
    errorResponses,
    respond,
    successResponseSchema,
} from "@/server/common/responses";
import {
    cambiarEstadoHabitacion,
    editarHabitacion,
    eliminarHabitacion,
    listarHabitaciones,
    obtenerHabitacion,
    registrarHabitacion,
} from "./service";

const tags = ["Habitaciones"];

export const habitacionRouter = new Elysia({ prefix: "/habitaciones" })
    .use(authed)
    .get(
        "/",
        async ({ query }) => respond(await listarHabitaciones(query), 200),
        {
            authed: true,
            query: habitacionSearchSchema,
            response: {
                200: successResponseSchema(
                    listaHabitacionesSchema,
                    "Habitaciones",
                ),
                ...errorResponses,
            },
            detail: {
                tags,
                summary:
                    "Listar habitaciones con panel de disponibilidad (ESP-0007)",
            },
        },
    )
    .post(
        "/",
        async ({ user, body }) =>
            respond(await registrarHabitacion(user, body), 201),
        {
            authed: true,
            body: createHabitacionSchema,
            response: {
                201: createdResponseSchema(habitacionSchema, "Habitacion"),
                ...errorResponses,
            },
            detail: { tags, summary: "Registrar habitación (ESP-0005)" },
        },
    )
    .get(
        "/:id",
        async ({ params }) => respond(await obtenerHabitacion(params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: {
                200: successResponseSchema(habitacionSchema, "Habitacion"),
                ...errorResponses,
            },
            detail: { tags, summary: "Consultar habitación" },
        },
    )
    .put(
        "/:id",
        async ({ user, params, body }) =>
            respond(await editarHabitacion(user, params.id, body), 200),
        {
            authed: true,
            params: idParamSchema,
            body: updateHabitacionSchema,
            response: {
                200: successResponseSchema(habitacionSchema, "Habitacion"),
                ...errorResponses,
            },
            detail: { tags, summary: "Editar habitación (ESP-0006)" },
        },
    )
    .put(
        "/:id/estado",
        async ({ user, params, body }) =>
            respond(
                await cambiarEstadoHabitacion(user, params.id, body.estado),
                200,
            ),
        {
            authed: true,
            params: idParamSchema,
            body: z.object({
                estado: estadoHabitacionSchema.extract([
                    "DISPONIBLE",
                    "MANTENIMIENTO",
                ]),
            }),
            response: {
                200: successResponseSchema(habitacionSchema, "Habitacion"),
                ...errorResponses,
            },
            detail: { tags, summary: "Alternar Disponible ⇄ Mantenimiento" },
        },
    )
    .delete(
        "/:id",
        async ({ user, params }) =>
            respond(await eliminarHabitacion(user, params.id), 200),
        {
            authed: true,
            params: idParamSchema,
            response: {
                200: successResponseSchema(
                    z.object({ id: z.string() }),
                    "DeleteHabitacion",
                ),
                ...errorResponses,
            },
            detail: { tags, summary: "Eliminar habitación (ESP-0008)" },
        },
    );
