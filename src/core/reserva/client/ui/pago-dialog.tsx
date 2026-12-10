"use client";

import { toast } from "sonner";
import { createPagoSchema, MODALIDADES } from "@/core/pago/domain/schemas";
import type { CreatePago } from "@/core/pago/domain/types";
import { useReservas } from "@/core/reserva/client/hooks";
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

/** Registrar pago de una reserva (ESP-0025). Transferencia exige datos bancarios (AVI_0009). */
export function PagoDialog({
    reserva,
    onOpenChange,
}: {
    reserva: Reserva;
    onOpenChange: (open: boolean) => void;
}) {
    const { useCreatePago } = useReservas();
    const create = useCreatePago();

    const defaultValues: CreatePago = {
        reservaId: reserva.id,
        monto: reserva.saldoPendiente,
        modalidadPago: "EFECTIVO",
    };

    const form = useAppForm({
        defaultValues,
        validators: { onChange: createPagoSchema },
        onSubmit: async ({ value }) => {
            const efectivo = value.modalidadPago === "EFECTIVO";
            await create.mutateAsync({
                ...value,
                numOperacion: efectivo ? undefined : value.numOperacion,
                entidadBancaria: efectivo ? undefined : value.entidadBancaria,
                fechaAcreditacion: efectivo
                    ? undefined
                    : value.fechaAcreditacion,
            });
            toast.success("Pago registrado correctamente.");
            onOpenChange(false);
        },
    });

    const textOpt = (
        name: "numOperacion" | "entidadBancaria",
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
                            value={field.state.value ?? ""}
                            onBlur={field.handleBlur}
                            onChange={(e) =>
                                field.handleChange(e.target.value || undefined)
                            }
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
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Registrar pago</DialogTitle>
                    <DialogDescription>
                        {reserva.huespedNombre} · Habitación{" "}
                        {reserva.habitacionNumero} · Saldo pendiente{" "}
                        <strong className="text-foreground">
                            {formatMoney(reserva.saldoPendiente)}
                        </strong>
                    </DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.handleSubmit();
                    }}
                >
                    <FieldGroup>
                        <form.Field name="monto">
                            {(field) => {
                                const bad = !field.state.meta.isValid;
                                return (
                                    <Field data-invalid={bad}>
                                        <FieldLabel htmlFor="pago-monto">
                                            Monto (S/) *
                                        </FieldLabel>
                                        <Input
                                            id="pago-monto"
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            value={
                                                Number.isNaN(field.state.value)
                                                    ? ""
                                                    : field.state.value
                                            }
                                            onBlur={field.handleBlur}
                                            onChange={(e) =>
                                                field.handleChange(
                                                    e.target.valueAsNumber,
                                                )
                                            }
                                            aria-invalid={bad}
                                        />
                                        {bad && (
                                            <FieldError
                                                errors={getFieldErrors(field)}
                                            />
                                        )}
                                    </Field>
                                );
                            }}
                        </form.Field>
                        <form.Field name="modalidadPago">
                            {(field) => (
                                <Field>
                                    <FieldLabel htmlFor="pago-modalidad">
                                        Modalidad de pago *
                                    </FieldLabel>
                                    <NativeSelect
                                        id="pago-modalidad"
                                        value={field.state.value}
                                        onChange={(e) =>
                                            field.handleChange(
                                                e.target
                                                    .value as (typeof MODALIDADES)[number],
                                            )
                                        }
                                    >
                                        {MODALIDADES.map((m) => (
                                            <option key={m} value={m}>
                                                {humanize(m)}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </Field>
                            )}
                        </form.Field>
                        <form.Subscribe
                            selector={(s) => s.values.modalidadPago}
                        >
                            {(modalidad) =>
                                modalidad === "TRANSFERENCIA" && (
                                    <>
                                        {textOpt(
                                            "numOperacion",
                                            "N° de operación",
                                            "pago-operacion",
                                        )}
                                        {textOpt(
                                            "entidadBancaria",
                                            "Entidad bancaria",
                                            "pago-entidad",
                                        )}
                                        <form.Field name="fechaAcreditacion">
                                            {(field) => {
                                                const bad =
                                                    !field.state.meta.isValid;
                                                return (
                                                    <Field data-invalid={bad}>
                                                        <FieldLabel htmlFor="pago-acreditacion">
                                                            Fecha de
                                                            acreditación *
                                                        </FieldLabel>
                                                        <Input
                                                            id="pago-acreditacion"
                                                            type="date"
                                                            value={
                                                                field.state
                                                                    .value ?? ""
                                                            }
                                                            onBlur={
                                                                field.handleBlur
                                                            }
                                                            onChange={(e) =>
                                                                field.handleChange(
                                                                    e.target
                                                                        .value ||
                                                                        undefined,
                                                                )
                                                            }
                                                            aria-invalid={bad}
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
                                    </>
                                )
                            }
                        </form.Subscribe>
                    </FieldGroup>
                    <DialogFooter className="mt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={create.isPending}
                        >
                            Cancelar
                        </Button>
                        <form.Subscribe selector={(s) => s.canSubmit}>
                            {(canSubmit) => (
                                <Button
                                    type="submit"
                                    disabled={!canSubmit || create.isPending}
                                >
                                    {create.isPending
                                        ? "Guardando…"
                                        : "Registrar pago"}
                                </Button>
                            )}
                        </form.Subscribe>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
