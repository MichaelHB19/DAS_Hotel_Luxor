import "server-only";
import type {
    CreateHabitacion,
    Habitacion,
    HabitacionSearch,
    ListaHabitaciones,
    UpdateHabitacion,
} from "@/core/habitacion/domain/types";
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
import {
    deleteHabitacion,
    findHabitacionById,
    findHabitacionByNumero,
    findHabitaciones,
    habitacionEnUso,
    habitacionTieneHistorial,
    insertHabitacion,
    patchHabitacion,
    toHabitacion,
} from "./repository";

export async function listarHabitaciones(
    params: HabitacionSearch,
): AsyncAppResult<ListaHabitaciones> {
    try {
        const all = (
            await findHabitaciones({
                ...params,
                q: "",
                estado: undefined,
                tipo: undefined,
            })
        ).map(toHabitacion);
        const items = (await findHabitaciones(params)).map(toHabitacion);
        const panel = {
            total: all.length,
            disponibles: all.filter((h) => h.estado === "DISPONIBLE").length,
            reservadas: all.filter((h) => h.estado === "RESERVADA").length,
            ocupadas: all.filter((h) => h.estado === "OCUPADA").length,
            mantenimiento: all.filter((h) => h.estado === "MANTENIMIENTO")
                .length,
        };
        return ok({ items, panel });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export async function obtenerHabitacion(
    id: string,
): AsyncAppResult<Habitacion> {
    try {
        const row = await findHabitacionById(id);
        return row
            ? ok(toHabitacion(row))
            : err(AppErrors.notFound({ targets: ["id"] }));
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export async function registrarHabitacion(
    actor: Actor,
    input: CreateHabitacion,
): AsyncAppResult<Habitacion> {
    try {
        if (await findHabitacionByNumero(input.numero)) {
            return err(
                AppErrors.conflict({
                    targets: ["numero"],
                    reason: "HAB_DUPLICADA",
                }),
            );
        }
        const row = await insertHabitacion({
            ...input,
            tarifaBase: input.tarifaBase.toFixed(2),
            estado: input.estado ?? "DISPONIBLE",
        });
        await registrarBitacora(
            actor,
            "habitacion.registrar",
            "habitacion",
            row.id,
            input.numero,
        );
        return ok(toHabitacion(row));
    } catch (cause) {
        if (pgCode(cause) === "23505")
            return err(
                AppErrors.conflict({
                    targets: ["numero"],
                    reason: "HAB_DUPLICADA",
                }),
            );
        return err(AppErrors.unexpected(cause));
    }
}

/** Editar (ESP-0006). Pasar a Mantenimiento exige que no haya reservas activas. */
export async function editarHabitacion(
    actor: Actor,
    id: string,
    input: UpdateHabitacion,
): AsyncAppResult<Habitacion> {
    try {
        const actual = await findHabitacionById(id);
        if (!actual) return err(AppErrors.notFound({ targets: ["id"] }));
        if (input.numero && (await findHabitacionByNumero(input.numero, id))) {
            return err(
                AppErrors.conflict({
                    targets: ["numero"],
                    reason: "HAB_DUPLICADA",
                }),
            );
        }
        if (input.estado && input.estado !== actual.estado) {
            const r = await validarCambioEstado(
                id,
                actual.estado,
                input.estado,
            );
            if (r) return err(r);
        }
        const { tarifaBase, ...rest } = input;
        const row = await patchHabitacion(id, {
            ...rest,
            ...(tarifaBase !== undefined
                ? { tarifaBase: tarifaBase.toFixed(2) }
                : {}),
        });
        if (!row) return err(AppErrors.notFound({ targets: ["id"] }));
        await registrarBitacora(
            actor,
            "habitacion.editar",
            "habitacion",
            id,
            input,
        );
        return ok(toHabitacion(row));
    } catch (cause) {
        if (pgCode(cause) === "23505")
            return err(
                AppErrors.conflict({
                    targets: ["numero"],
                    reason: "HAB_DUPLICADA",
                }),
            );
        return err(AppErrors.unexpected(cause));
    }
}

async function validarCambioEstado(id: string, de: string, a: string) {
    // El flujo Disponible→Reservada→Ocupada→Disponible lo mueven las reservas y el check-in/out;
    // a mano solo se conmuta Disponible ⇄ Mantenimiento (Vista de Estados, Fig. 13).
    if (de === "OCUPADA") return AppErrors.conflict({ reason: "HAB_OCUPADA" });
    if (a === "MANTENIMIENTO" && (await habitacionEnUso(id))) {
        return AppErrors.conflict({ reason: "HAB_MANT_CON_RESERVAS" });
    }
    if (a === "OCUPADA" || a === "RESERVADA")
        return AppErrors.conflict({ reason: "HAB_OCUPADA" });
    return null;
}

export async function cambiarEstadoHabitacion(
    actor: Actor,
    id: string,
    estado: "DISPONIBLE" | "MANTENIMIENTO",
): AsyncAppResult<Habitacion> {
    return editarHabitacion(actor, id, { estado });
}

/** ESP-0008: ERR_0004 si hay reservas activas o check-in en curso; irreversible. */
export async function eliminarHabitacion(
    actor: Actor,
    id: string,
): AsyncAppResult<{ id: string }> {
    try {
        if (!(await findHabitacionById(id)))
            return err(AppErrors.notFound({ targets: ["id"] }));
        if (
            (await habitacionEnUso(id)) ||
            (await habitacionTieneHistorial(id))
        ) {
            return err(AppErrors.conflict({ reason: "ERR_0004" }));
        }
        await deleteHabitacion(id);
        await registrarBitacora(actor, "habitacion.eliminar", "habitacion", id);
        return ok({ id });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}
