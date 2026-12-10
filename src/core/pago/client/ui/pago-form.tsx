"use client";

import { useState } from "react";
import { usePagos } from "@/core/pago/client/hooks";
import {
    createPagoSchema,
    type MODALIDADES,
    updatePagoSchema,
} from "@/core/pago/domain/schemas";
import type { Pago } from "@/core/pago/domain/types";
import { NativeSelect } from "@/frontend/components/app/native-select";
import { Button } from "@/frontend/components/ui/button";
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/frontend/components/ui/field";
import { Input } from "@/frontend/components/ui/input";
import { useAppForm } from "@/frontend/hooks/use-tanstack-form";
import { formatMoney, formatShortDate } from "@/frontend/lib/format";

type Modalidad = (typeof MODALIDADES)[number];

type PagoFormValues = {
    reservaId: string;
    monto: string;
    modalidadPago: Modalidad;
    numOperacion: string;
    entidadBancaria: string;
    fechaAcreditacion: string;
};

export type PagoPayload = {
    reservaId: string;
    monto: number;
    modalidadPago: Modalidad;
    numOperacion: string | null;
    entidadBancaria: string | null;
    fechaAcreditacion: string | null;
};

const vacio = (s: string) => (s.trim() === "" ? null : s.trim());

const toPayload = (v: PagoFormValues): PagoPayload => {
    const transf = v.modalidadPago === "TRANSFERENCIA";
    return {
        reservaId: v.reservaId,
        monto: v.monto.trim() === "" ? Number.NaN : Number(v.monto),
        modalidadPago: v.modalidadPago,
        numOperacion: transf ? vacio(v.numOperacion) : null,
        entidadBancaria: transf ? vacio(v.entidadBancaria) : null,
        fechaAcreditacion: transf ? vacio(v.fechaAcreditacion) : null,
    };
};

const validar =
    (editing: boolean) =>
    ({ value }: { value: PagoFormValues }) => {
        const p = toPayload(value);
        const result = editing
            ? updatePagoSchema.safeParse(p)
            : createPagoSchema.safeParse(p);
        if (result.success) return undefined;
        const fields: Record<string, string> = {};
        for (const issue of result.error.issues) {
            const key = String(issue.path[0] ?? "");
            if (key && !fields[key]) fields[key] = issue.message;
        }
        if (!editing && !value.reservaId)
            fields.reservaId = "Seleccione una reserva";
        return { fields };
    };

const errorsOf = (errors: unknown[]) =>
    errors
        .map((e) =>
            typeof e === "string"
                ? { message: e }
                : (e as { message?: string }),
        )
        .filter(Boolean);

type ReservaOpcion = {
    id: string;
    huespedNombre: string;
    habitacionNumero: string;
    fechaIngreso: string;
    fechaSalida: string;
    saldoPendiente: number;
    estado: string;
};

function ReservaPicker({
    value,
    onSelect,
    invalid,
}: {
    value: ReservaOpcion | null;
    onSelect: (r: ReservaOpcion | null) => void;
    invalid: boolean;
}) {
    const { useReservas } = usePagos();
    const [q, setQ] = useState("");
    const query = useReservas(q);
    const opciones = (query.data?.response?.items ?? []).filter(
        (r) => r.estado !== "CANCELADA" && r.saldoPendiente > 0,
    );

    if (value) {
        return (
            <div className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm">
                <span>
                    <strong>{value.huespedNombre}</strong> · Hab.{" "}
                    {value.habitacionNumero} ·{" "}
                    {formatShortDate(value.fechaIngreso)} al{" "}
                    {formatShortDate(value.fechaSalida)} · Saldo{" "}
                    {formatMoney(value.saldoPendiente)}
                </span>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onSelect(null)}
                >
                    Cambiar
                </Button>
            </div>
        );
    }
    return (
        <div className="flex flex-col gap-1">
            <Input
                id="pag-reserva"
                type="search"
                aria-invalid={invalid}
                placeholder="Buscar por huésped, documento o habitación (mín. 2 letras)"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                autoComplete="off"
            />
            {q.trim().length >= 2 && (
                <ul
                    id="pag-reserva-lista"
                    aria-label="Reservas con saldo pendiente"
                    className="max-h-48 overflow-y-auto rounded-md border"
                >
                    {opciones.length === 0 && !query.isLoading && (
                        <li className="p-2 text-muted-foreground text-sm">
                            No hay reservas con saldo pendiente.
                        </li>
                    )}
                    {opciones.map((r) => (
                        <li key={r.id}>
                            <button
                                type="button"
                                className="w-full px-3 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent"
                                onClick={() => onSelect(r)}
                            >
                                <strong>{r.huespedNombre}</strong> · Hab.{" "}
                                {r.habitacionNumero} ·{" "}
                                {formatShortDate(r.fechaIngreso)} al{" "}
                                {formatShortDate(r.fechaSalida)} · Saldo{" "}
                                {formatMoney(r.saldoPendiente)}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function PagoForm({
    pago,
    pending,
    onSubmit,
    onCancel,
}: {
    pago?: Pago;
    pending: boolean;
    onSubmit: (v: PagoPayload) => void;
    onCancel: () => void;
}) {
    const editing = Boolean(pago);
    const [reserva, setReserva] = useState<ReservaOpcion | null>(null);

    const form = useAppForm({
        defaultValues: {
            reservaId: pago?.reservaId ?? "",
            monto: pago ? String(pago.monto) : "",
            modalidadPago: pago?.modalidadPago ?? "EFECTIVO",
            numOperacion: pago?.numOperacion ?? "",
            entidadBancaria: pago?.entidadBancaria ?? "",
            fechaAcreditacion: pago?.fechaAcreditacion ?? "",
        } as PagoFormValues,
        validators: { onChange: validar(editing) },
        onSubmit: ({ value }) => onSubmit(toPayload(value)),
    });

    const transferField = (
        name: "numOperacion" | "entidadBancaria" | "fechaAcreditacion",
        label: string,
        type = "text",
    ) => (
        <form.Subscribe
            selector={(s) => s.values.modalidadPago === "TRANSFERENCIA"}
        >
            {(transf) => (
                <form.Field name={name}>
                    {(field) => {
                        const hasError =
                            transf &&
                            field.state.meta.isTouched &&
                            field.state.meta.errors.length > 0;
                        return (
                            <Field data-invalid={hasError}>
                                <FieldLabel htmlFor={`pag-${name}`}>
                                    {label}
                                    {transf && " *"}
                                </FieldLabel>
                                <Input
                                    id={`pag-${name}`}
                                    type={type}
                                    disabled={!transf}
                                    value={transf ? field.state.value : ""}
                                    onBlur={field.handleBlur}
                                    onChange={(e) =>
                                        field.handleChange(e.target.value)
                                    }
                                    aria-invalid={hasError}
                                />
                                {hasError && (
                                    <FieldError
                                        errors={errorsOf(
                                            field.state.meta.errors,
                                        )}
                                    />
                                )}
                            </Field>
                        );
                    }}
                </form.Field>
            )}
        </form.Subscribe>
    );

    return (
        <form
            noValidate
            onSubmit={(e) => {
                e.preventDefault();
                form.handleSubmit();
            }}
            className="flex flex-col gap-4"
        >
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    {editing ? (
                        <Field>
                            <FieldLabel>Reserva</FieldLabel>
                            <p className="text-sm">
                                {pago?.huespedNombre} · Hab.{" "}
                                {pago?.habitacionNumero}
                            </p>
                        </Field>
                    ) : (
                        <form.Field name="reservaId">
                            {(field) => {
                                const hasError =
                                    field.state.meta.isTouched &&
                                    field.state.meta.errors.length > 0;
                                return (
                                    <Field data-invalid={hasError}>
                                        <FieldLabel htmlFor="pag-reserva">
                                            Reserva *
                                        </FieldLabel>
                                        <ReservaPicker
                                            value={reserva}
                                            invalid={hasError}
                                            onSelect={(r) => {
                                                setReserva(r);
                                                field.handleChange(r?.id ?? "");
                                                field.handleBlur();
                                            }}
                                        />
                                        {hasError && (
                                            <FieldError
                                                errors={errorsOf(
                                                    field.state.meta.errors,
                                                )}
                                            />
                                        )}
                                    </Field>
                                );
                            }}
                        </form.Field>
                    )}
                </div>
                <form.Field name="monto">
                    {(field) => {
                        const hasError =
                            field.state.meta.isTouched &&
                            field.state.meta.errors.length > 0;
                        return (
                            <Field data-invalid={hasError}>
                                <FieldLabel htmlFor="pag-monto">
                                    Monto (S/) *
                                </FieldLabel>
                                <Input
                                    id="pag-monto"
                                    type="number"
                                    inputMode="decimal"
                                    step="0.01"
                                    min="0"
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(e) =>
                                        field.handleChange(e.target.value)
                                    }
                                    aria-invalid={hasError}
                                />
                                {reserva && (
                                    <p className="text-muted-foreground text-xs">
                                        Saldo pendiente:{" "}
                                        {formatMoney(reserva.saldoPendiente)}
                                    </p>
                                )}
                                {hasError && (
                                    <FieldError
                                        errors={errorsOf(
                                            field.state.meta.errors,
                                        )}
                                    />
                                )}
                            </Field>
                        );
                    }}
                </form.Field>
                <form.Field name="modalidadPago">
                    {(field) => (
                        <Field>
                            <FieldLabel htmlFor="pag-modalidad">
                                Modalidad de pago *
                            </FieldLabel>
                            <NativeSelect
                                id="pag-modalidad"
                                value={field.state.value}
                                onChange={(e) =>
                                    field.handleChange(
                                        e.target.value as Modalidad,
                                    )
                                }
                            >
                                <option value="EFECTIVO">Efectivo</option>
                                <option value="TRANSFERENCIA">
                                    Transferencia
                                </option>
                            </NativeSelect>
                        </Field>
                    )}
                </form.Field>
                {transferField("numOperacion", "N° de operación")}
                {transferField("entidadBancaria", "Entidad bancaria")}
                {transferField(
                    "fechaAcreditacion",
                    "Fecha de acreditación",
                    "date",
                )}
            </FieldGroup>
            <p className="text-muted-foreground text-xs">
                El responsable y la fecha del pago se asignan automáticamente.
            </p>
            <div className="flex justify-end gap-2">
                <Button
                    type="button"
                    variant="outline"
                    onClick={onCancel}
                    disabled={pending}
                >
                    Cancelar
                </Button>
                <Button type="submit" disabled={pending}>
                    {pending
                        ? "Guardando…"
                        : editing
                          ? "Guardar cambios"
                          : "Registrar pago"}
                </Button>
            </div>
        </form>
    );
}
