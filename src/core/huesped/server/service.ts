import "server-only";
import type { Paginated } from "@/core/common/pagination";
import type {
    CreateHuesped,
    HistorialHuesped,
    Huesped,
    HuespedSearch,
    UpdateHuesped,
} from "@/core/huesped/domain/types";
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
    deleteHuesped,
    findEstadias,
    findHuespedById,
    findHuespedesPage,
    huespedTieneRelaciones,
    insertHuesped,
    patchHuesped,
    toHuesped,
} from "./repository";

export async function buscarHuespedes(
    params: HuespedSearch,
): AsyncAppResult<Paginated<Huesped>> {
    try {
        const { rows, total } = await findHuespedesPage(params);
        return ok({
            items: rows.map(toHuesped),
            total,
            page: params.page,
            perPage: params.perPage,
            pageCount: Math.ceil(total / params.perPage),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export async function obtenerHuesped(id: string): AsyncAppResult<Huesped> {
    try {
        const row = await findHuespedById(id);
        return row
            ? ok(toHuesped(row))
            : err(AppErrors.notFound({ targets: ["id"] }));
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export async function registrarHuesped(
    actor: Actor,
    input: CreateHuesped,
): AsyncAppResult<Huesped> {
    try {
        const row = await insertHuesped({
            ...input,
            correo: input.correo ?? null,
        });
        await registrarBitacora(
            actor,
            "huesped.registrar",
            "huesped",
            row.id,
            input.numDocumento,
        );
        return ok(toHuesped(row));
    } catch (cause) {
        if (pgCode(cause) === "23505") {
            return err(
                AppErrors.conflict({
                    targets: ["numDocumento"],
                    reason: "ERR_0006",
                }),
            );
        }
        return err(AppErrors.unexpected(cause));
    }
}

export async function editarHuesped(
    actor: Actor,
    id: string,
    input: UpdateHuesped,
): AsyncAppResult<Huesped> {
    try {
        const row = await patchHuesped(id, input);
        if (!row) return err(AppErrors.notFound({ targets: ["id"] }));
        await registrarBitacora(actor, "huesped.editar", "huesped", id);
        return ok(toHuesped(row));
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

/** ESP-0020: bloqueado si hay reservas o historial asociados. */
export async function eliminarHuesped(
    actor: Actor,
    id: string,
): AsyncAppResult<{ id: string }> {
    try {
        if (!(await findHuespedById(id)))
            return err(AppErrors.notFound({ targets: ["id"] }));
        if (await huespedTieneRelaciones(id)) {
            return err(AppErrors.conflict({ reason: "HUE_CON_RESERVAS" }));
        }
        await deleteHuesped(id);
        await registrarBitacora(actor, "huesped.eliminar", "huesped", id);
        return ok({ id });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

export async function historialDeHuesped(
    id: string,
): AsyncAppResult<HistorialHuesped> {
    try {
        const row = await findHuespedById(id);
        if (!row) return err(AppErrors.notFound({ targets: ["id"] }));
        const estadias = await findEstadias(id);
        return ok({
            huesped: toHuesped(row),
            estadias: estadias.map((e) => ({
                id: e.id,
                reservaId: e.reservaId,
                fechaIngreso: e.fechaIngreso,
                fechaSalida: e.fechaSalida,
                tipoHabitacion: e.tipoHabitacion,
                observaciones: e.observaciones,
            })),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}
