"use client";

import { toast } from "sonner";
import {
    createHuespedSchema,
    TIPOS_DOCUMENTO,
} from "@/core/huesped/domain/schemas";
import type { CreateHuesped, Huesped } from "@/core/huesped/domain/types";
import { useReservas } from "@/core/reserva/client/hooks";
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
import { getFieldErrors } from "./form-utils";

const DEFAULTS: CreateHuesped = {
    tipoDocumento: "DNI",
    numDocumento: "",
    nombres: "",
    apellidos: "",
    nacionalidad: "Peruana",
    sexo: "MASCULINO",
    telefono: "",
};

/** Alta rápida de huésped desde el flujo de reserva (ESP-0017). */
export function HuespedFormDialog({
    onOpenChange,
    onCreated,
}: {
    onOpenChange: (open: boolean) => void;
    onCreated: (huesped: Huesped) => void;
}) {
    const { useCreateHuesped } = useReservas();
    const create = useCreateHuesped();

    const form = useAppForm({
        defaultValues: DEFAULTS,
        validators: { onChange: createHuespedSchema },
        onSubmit: async ({ value }) => {
            const res = await create.mutateAsync(value);
            toast.success("Huésped registrado correctamente.");
            onCreated(res.response);
            onOpenChange(false);
        },
    });

    const text = (
        name: "numDocumento" | "nombres" | "apellidos" | "nacionalidad",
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
                            value={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(e) => field.handleChange(e.target.value)}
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
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>Nuevo huésped</DialogTitle>
                    <DialogDescription>
                        Los campos marcados con * son obligatorios.
                    </DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    onSubmit={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        form.handleSubmit();
                    }}
                >
                    <FieldGroup>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <form.Field name="tipoDocumento">
                                {(field) => (
                                    <Field>
                                        <FieldLabel htmlFor="hue-tipodoc">
                                            Tipo de documento *
                                        </FieldLabel>
                                        <NativeSelect
                                            id="hue-tipodoc"
                                            value={field.state.value}
                                            onChange={(e) =>
                                                field.handleChange(
                                                    e.target
                                                        .value as (typeof TIPOS_DOCUMENTO)[number],
                                                )
                                            }
                                        >
                                            {TIPOS_DOCUMENTO.map((t) => (
                                                <option key={t} value={t}>
                                                    {humanize(t)}
                                                </option>
                                            ))}
                                        </NativeSelect>
                                    </Field>
                                )}
                            </form.Field>
                            {text(
                                "numDocumento",
                                "N° de documento",
                                "hue-numdoc",
                            )}
                            {text("nombres", "Nombres", "hue-nombres")}
                            {text("apellidos", "Apellidos", "hue-apellidos")}
                            {text(
                                "nacionalidad",
                                "Nacionalidad",
                                "hue-nacionalidad",
                            )}
                            <form.Field name="sexo">
                                {(field) => (
                                    <Field>
                                        <FieldLabel htmlFor="hue-sexo">
                                            Sexo *
                                        </FieldLabel>
                                        <NativeSelect
                                            id="hue-sexo"
                                            value={field.state.value}
                                            onChange={(e) =>
                                                field.handleChange(
                                                    e.target.value as
                                                        | "MASCULINO"
                                                        | "FEMENINO",
                                                )
                                            }
                                        >
                                            <option value="MASCULINO">
                                                Masculino
                                            </option>
                                            <option value="FEMENINO">
                                                Femenino
                                            </option>
                                        </NativeSelect>
                                    </Field>
                                )}
                            </form.Field>
                            <form.Field name="telefono">
                                {(field) => {
                                    const bad = !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={bad}>
                                            <FieldLabel htmlFor="hue-telefono">
                                                Teléfono (9 dígitos) *
                                            </FieldLabel>
                                            <Input
                                                id="hue-telefono"
                                                inputMode="numeric"
                                                maxLength={9}
                                                value={field.state.value}
                                                onBlur={field.handleBlur}
                                                onChange={(e) =>
                                                    field.handleChange(
                                                        e.target.value.replace(
                                                            /\D/g,
                                                            "",
                                                        ),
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
                            <form.Field name="correo">
                                {(field) => {
                                    const bad = !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={bad}>
                                            <FieldLabel htmlFor="hue-correo">
                                                Correo electrónico
                                            </FieldLabel>
                                            <Input
                                                id="hue-correo"
                                                type="email"
                                                value={field.state.value ?? ""}
                                                onBlur={field.handleBlur}
                                                onChange={(e) =>
                                                    field.handleChange(
                                                        e.target.value ||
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
                        </div>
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
                                        : "Registrar huésped"}
                                </Button>
                            )}
                        </form.Subscribe>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
