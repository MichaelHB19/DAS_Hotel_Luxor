"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { todayISO } from "@/core/common/pagination";
import { TIPOS_HABITACION } from "@/core/habitacion/domain/schemas";
import type { Huesped } from "@/core/huesped/domain/types";
import { useReservas } from "@/core/reserva/client/hooks";
import {
    type ReservaFormValues,
    reservaFormSchema,
} from "@/core/reserva/client/validation";
import { ORIGENES } from "@/core/reserva/domain/schemas";
import type { Reserva } from "@/core/reserva/domain/types";
import { NativeSelect } from "@/frontend/components/app/native-select";
import { humanize } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/frontend/components/ui/dialog";
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/frontend/components/ui/field";
import { Input } from "@/frontend/components/ui/input";
import { useAppForm } from "@/frontend/hooks/use-tanstack-form";
import { formatMoney } from "@/frontend/lib/format";
import { getFieldErrors } from "./form-utils";
import { HuespedPicker } from "./huesped-picker";

const addDays = (iso: string, n: number) =>
    new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
        .toISOString()
        .slice(0, 10);

const ORIGEN_LABEL: Record<(typeof ORIGENES)[number], string> = {
    DIRECTO: "Directo",
    BOOKING: "Booking",
    AIRBNB: "Airbnb",
};

type Busqueda = { fechaIngreso: string; fechaSalida: string; tipo: string };

/** Registro (WIR_0014) y edición de reserva. Se monta una vez por registro. */
export function ReservaFormDialog({
    reserva,
    onOpenChange,
}: {
    /** null = nueva reserva. */
    reserva: Reserva | null;
    onOpenChange: (open: boolean) => void;
}) {
    const { useCreate, useUpdate, useDisponibilidad } = useReservas();
    const create = useCreate();
    const update = useUpdate(reserva?.id ?? "");
    const editing = reserva !== null;
    const pending = create.isPending || update.isPending;

    const hoy = todayISO();
    const [huesped, setHuesped] = useState<Huesped | null>(null);
    const [tipo, setTipo] = useState<string>(reserva?.habitacionTipo ?? "");
    // En edición la búsqueda arranca con los datos vigentes (la propia reserva se excluye del conflicto).
    const [busqueda, setBusqueda] = useState<Busqueda | null>(
        reserva
            ? {
                  fechaIngreso: reserva.fechaIngreso,
                  fechaSalida: reserva.fechaSalida,
                  tipo: reserva.habitacionTipo,
              }
            : null,
    );

    const defaultValues: ReservaFormValues = {
        huespedId: reserva?.huespedId ?? "",
        habitacionId: reserva?.habitacionId ?? "",
        fechaIngreso: reserva?.fechaIngreso ?? hoy,
        fechaSalida: reserva?.fechaSalida ?? addDays(hoy, 1),
        estado: reserva?.estado === "CONFIRMADA" ? "CONFIRMADA" : "PENDIENTE",
        origen: reserva?.origen ?? "DIRECTO",
        comision: reserva?.comision ?? 0,
    };

    const form = useAppForm({
        defaultValues,
        validators: { onChange: reservaFormSchema },
        onSubmit: async ({ value }) => {
            const comision = value.origen === "DIRECTO" ? 0 : value.comision;
            if (editing) {
                await update.mutateAsync({
                    habitacionId: value.habitacionId,
                    fechaIngreso: value.fechaIngreso,
                    fechaSalida: value.fechaSalida,
                    origen: value.origen,
                    comision,
                });
            } else {
                await create.mutateAsync({ ...value, comision });
            }
            toast.success(
                editing
                    ? "Reserva actualizada correctamente."
                    : "Reserva registrada correctamente.",
            );
            onOpenChange(false);
        },
    });

    const { data: dispData, isFetching: buscando } = useDisponibilidad(
        {
            fechaIngreso: busqueda?.fechaIngreso ?? hoy,
            fechaSalida: busqueda?.fechaSalida ?? addDays(hoy, 1),
            tipo: (busqueda?.tipo || undefined) as
                | (typeof TIPOS_HABITACION)[number]
                | undefined,
            excluirReserva: reserva?.id,
        },
        busqueda !== null,
    );
    const disp = busqueda ? dispData?.response : undefined;

    const buscarDisponibilidad = () => {
        const { fechaIngreso, fechaSalida } = form.state.values;
        if (!fechaIngreso || !fechaSalida || fechaSalida <= fechaIngreso) {
            toast.error(
                "La fecha de salida debe ser posterior a la fecha de ingreso.",
            );
            return;
        }
        form.setFieldValue("habitacionId", "");
        setBusqueda({ fechaIngreso, fechaSalida, tipo });
    };

    const invalidarBusqueda = () => {
        setBusqueda(null);
        form.setFieldValue("habitacionId", "");
    };

    const dateField = (
        name: "fechaIngreso" | "fechaSalida",
        label: string,
        id: string,
    ) => (
        <form.Field name={name}>
            {(field) => {
                const bad = !field.state.meta.isValid;
                return (
                    <Field data-invalid={bad}>
                        <FieldLabel htmlFor={id}>{label} *</FieldLabel>
                        <Input
                            id={id}
                            type="date"
                            value={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(e) => {
                                field.handleChange(e.target.value);
                                invalidarBusqueda();
                            }}
                            aria-invalid={bad}
                        />
                        {bad && <FieldError errors={getFieldErrors(field)} />}
                    </Field>
                );
            }}
        </form.Field>
    );

    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {editing ? "Editar reserva" : "Nueva reserva"}
                    </DialogTitle>
                    <DialogDescription>
                        Los campos marcados con * son obligatorios.
                    </DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    className="grid gap-5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.handleSubmit();
                    }}
                >
                    <section className="grid gap-2 rounded-lg border p-4">
                        <h3 className="font-medium text-sm">Huésped</h3>
                        {editing ? (
                            <p className="text-sm">
                                {reserva.huespedNombre} ·{" "}
                                {reserva.huespedDocumento}
                            </p>
                        ) : (
                            <form.Field name="huespedId">
                                {(field) => (
                                    <div className="grid gap-2">
                                        <HuespedPicker
                                            value={huesped}
                                            onChange={(h) => {
                                                setHuesped(h);
                                                field.handleChange(h.id);
                                            }}
                                        />
                                        {field.state.meta.isTouched &&
                                            !field.state.meta.isValid && (
                                                <FieldError
                                                    errors={getFieldErrors(
                                                        field,
                                                    )}
                                                />
                                            )}
                                    </div>
                                )}
                            </form.Field>
                        )}
                    </section>

                    <section className="grid gap-4 rounded-lg border p-4">
                        <h3 className="font-medium text-sm">
                            Datos de la reserva
                        </h3>
                        <FieldGroup>
                            <div className="grid gap-4 sm:grid-cols-3">
                                {dateField(
                                    "fechaIngreso",
                                    "Fecha de ingreso",
                                    "res-ingreso",
                                )}
                                {dateField(
                                    "fechaSalida",
                                    "Fecha de salida",
                                    "res-salida",
                                )}
                                <Field>
                                    <FieldLabel htmlFor="res-tipo">
                                        Tipo de habitación
                                    </FieldLabel>
                                    <NativeSelect
                                        id="res-tipo"
                                        value={tipo}
                                        onChange={(e) => {
                                            setTipo(e.target.value);
                                            invalidarBusqueda();
                                        }}
                                    >
                                        <option value="">Todos</option>
                                        {TIPOS_HABITACION.map((t) => (
                                            <option key={t} value={t}>
                                                {humanize(t)}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </Field>
                            </div>
                            <div>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={buscarDisponibilidad}
                                    disabled={buscando}
                                >
                                    <Search />{" "}
                                    {buscando
                                        ? "Buscando…"
                                        : "Buscar disponibilidad"}
                                </Button>
                            </div>
                            <form.Field name="habitacionId">
                                {(field) => {
                                    const bad =
                                        field.state.meta.isTouched &&
                                        !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={bad}>
                                            <FieldLabel htmlFor="res-habitacion">
                                                Habitación disponible *
                                            </FieldLabel>
                                            <NativeSelect
                                                id="res-habitacion"
                                                value={field.state.value}
                                                disabled={!disp}
                                                onBlur={field.handleBlur}
                                                onChange={(e) =>
                                                    field.handleChange(
                                                        e.target.value,
                                                    )
                                                }
                                                aria-invalid={bad}
                                            >
                                                <option value="">
                                                    {!disp
                                                        ? "Busque disponibilidad primero"
                                                        : disp.habitaciones
                                                                .length
                                                          ? "Seleccione una habitación"
                                                          : "No hay habitaciones libres"}
                                                </option>
                                                {disp?.habitaciones.map((h) => (
                                                    <option
                                                        key={h.id}
                                                        value={h.id}
                                                    >
                                                        {h.numero} ·{" "}
                                                        {humanize(h.tipo)} ·
                                                        cap. {h.capacidadMaxima}{" "}
                                                        ·{" "}
                                                        {formatMoney(
                                                            h.tarifaBase,
                                                        )}
                                                        /noche
                                                    </option>
                                                ))}
                                            </NativeSelect>
                                            {bad && (
                                                <FieldError
                                                    errors={getFieldErrors(
                                                        field,
                                                    )}
                                                />
                                            )}
                                        </Field>
                                    );
                                }}
                            </form.Field>
                            <form.Subscribe
                                selector={(s) => s.values.habitacionId}
                            >
                                {(habitacionId) => {
                                    const sel = disp?.habitaciones.find(
                                        (h) => h.id === habitacionId,
                                    );
                                    return (
                                        <dl
                                            className="grid grid-cols-3 gap-4 rounded-md bg-muted/50 p-3 text-sm"
                                            aria-label="Resumen de importe (solo lectura)"
                                        >
                                            <div>
                                                <dt className="text-muted-foreground">
                                                    Noches
                                                </dt>
                                                <dd className="font-medium">
                                                    {sel && disp
                                                        ? disp.numNoches
                                                        : "—"}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-muted-foreground">
                                                    Tarifa por noche
                                                </dt>
                                                <dd className="font-medium">
                                                    {sel
                                                        ? formatMoney(
                                                              sel.tarifaBase,
                                                          )
                                                        : "—"}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-muted-foreground">
                                                    Importe total
                                                </dt>
                                                <dd className="font-semibold">
                                                    {sel
                                                        ? formatMoney(
                                                              sel.importeTotal,
                                                          )
                                                        : "—"}
                                                </dd>
                                            </div>
                                        </dl>
                                    );
                                }}
                            </form.Subscribe>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <form.Field name="origen">
                                    {(field) => (
                                        <Field>
                                            <FieldLabel htmlFor="res-origen">
                                                Origen *
                                            </FieldLabel>
                                            <NativeSelect
                                                id="res-origen"
                                                value={field.state.value}
                                                onChange={(e) =>
                                                    field.handleChange(
                                                        e.target
                                                            .value as (typeof ORIGENES)[number],
                                                    )
                                                }
                                            >
                                                {ORIGENES.map((o) => (
                                                    <option key={o} value={o}>
                                                        {ORIGEN_LABEL[o]}
                                                    </option>
                                                ))}
                                            </NativeSelect>
                                        </Field>
                                    )}
                                </form.Field>
                                <form.Subscribe
                                    selector={(s) => s.values.origen}
                                >
                                    {(origen) =>
                                        origen !== "DIRECTO" && (
                                            <form.Field name="comision">
                                                {(field) => {
                                                    const bad =
                                                        !field.state.meta
                                                            .isValid;
                                                    return (
                                                        <Field
                                                            data-invalid={bad}
                                                        >
                                                            <FieldLabel htmlFor="res-comision">
                                                                Comisión (S/) *
                                                            </FieldLabel>
                                                            <Input
                                                                id="res-comision"
                                                                type="number"
                                                                min={0}
                                                                step="0.01"
                                                                value={
                                                                    Number.isNaN(
                                                                        field
                                                                            .state
                                                                            .value,
                                                                    )
                                                                        ? ""
                                                                        : field
                                                                              .state
                                                                              .value
                                                                }
                                                                onBlur={
                                                                    field.handleBlur
                                                                }
                                                                onChange={(e) =>
                                                                    field.handleChange(
                                                                        e.target
                                                                            .valueAsNumber,
                                                                    )
                                                                }
                                                                aria-invalid={
                                                                    bad
                                                                }
                                                            />
                                                            {bad && (
                                                                <FieldError
                                                                    errors={getFieldErrors(
                                                                        field,
                                                                    )}
                                                                />
                                                            )}
                                                        </Field>
                                                    );
                                                }}
                                            </form.Field>
                                        )
                                    }
                                </form.Subscribe>
                                {!editing && (
                                    <form.Field name="estado">
                                        {(field) => (
                                            <Field>
                                                <FieldLabel htmlFor="res-estado">
                                                    Estado inicial
                                                </FieldLabel>
                                                <NativeSelect
                                                    id="res-estado"
                                                    value={
                                                        field.state.value ??
                                                        "PENDIENTE"
                                                    }
                                                    onChange={(e) =>
                                                        field.handleChange(
                                                            e.target.value as
                                                                | "PENDIENTE"
                                                                | "CONFIRMADA",
                                                        )
                                                    }
                                                >
                                                    <option value="PENDIENTE">
                                                        Pendiente
                                                    </option>
                                                    <option value="CONFIRMADA">
                                                        Confirmada
                                                    </option>
                                                </NativeSelect>
                                            </Field>
                                        )}
                                    </form.Field>
                                )}
                            </div>
                        </FieldGroup>
                    </section>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={pending}
                        >
                            Cancelar
                        </Button>
                        <form.Subscribe selector={(s) => s.canSubmit}>
                            {(canSubmit) => (
                                <Button
                                    type="submit"
                                    disabled={!canSubmit || pending}
                                >
                                    {pending ? "Guardando…" : "Guardar reserva"}
                                </Button>
                            )}
                        </form.Subscribe>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
