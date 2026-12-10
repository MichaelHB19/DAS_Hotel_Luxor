"use client";

import { toast } from "sonner";
import { useHabitaciones } from "@/core/habitacion/client/hooks";
import {
    type HabitacionFormValues,
    habitacionFormSchema,
} from "@/core/habitacion/client/validation";
import { TIPOS_HABITACION } from "@/core/habitacion/domain/schemas";
import type { Habitacion } from "@/core/habitacion/domain/types";
import { AppSelect } from "@/frontend/components/app/native-select";
import { humanize } from "@/frontend/components/app/status-badge";
import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertIcon,
} from "@/frontend/components/motion/alert";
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
import { Textarea } from "@/frontend/components/ui/textarea";
import { useAppForm } from "@/frontend/hooks/use-tanstack-form";

const getFieldErrors = (field: { state: { meta: { errors: unknown[] } } }) =>
    field.state.meta.errors.map((e) =>
        typeof e === "string" ? { message: e } : (e as { message?: string }),
    );

/** Alta (WIR_0019 registro) y edición (modo edición) de habitación; remonta por registro. */
export function HabitacionFormDialog({
    habitacion,
    onOpenChange,
}: {
    /** null = alta. */
    habitacion: Habitacion | null;
    onOpenChange: (open: boolean) => void;
}) {
    const { useCreate, useUpdate } = useHabitaciones();
    const create = useCreate();
    const update = useUpdate(habitacion?.id ?? "");
    const editing = habitacion !== null;
    const pending = create.isPending || update.isPending;

    const form = useAppForm({
        defaultValues: {
            numero: habitacion?.numero ?? "",
            tipo: habitacion?.tipo ?? "SIMPLE",
            capacidadMaxima: habitacion?.capacidadMaxima ?? 1,
            tarifaBase: habitacion?.tarifaBase ?? 0,
            piso: habitacion?.piso ?? "",
            descripcion: habitacion?.descripcion ?? "",
            observaciones: habitacion?.observaciones ?? "",
            estado:
                habitacion?.estado === "MANTENIMIENTO"
                    ? "MANTENIMIENTO"
                    : "DISPONIBLE",
        } as HabitacionFormValues,
        validators: { onChange: habitacionFormSchema },
        onSubmit: async ({ value }) => {
            const { estado, ...rest } = value;
            if (editing) {
                await update.mutateAsync({
                    ...rest,
                    descripcion: rest.descripcion.trim() || null,
                    observaciones: rest.observaciones.trim() || null,
                });
            } else {
                await create.mutateAsync({
                    ...rest,
                    estado,
                    descripcion: rest.descripcion.trim() || undefined,
                    observaciones: rest.observaciones.trim() || undefined,
                });
            }
            toast.success("Habitación guardada correctamente.");
            onOpenChange(false);
        },
    });

    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>
                        {editing
                            ? `Editar habitación ${habitacion.numero}`
                            : "Nueva habitación"}
                    </DialogTitle>
                    <DialogDescription>
                        Los campos marcados con * son obligatorios.
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-4"
                    noValidate
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.handleSubmit();
                    }}
                >
                    <FieldGroup>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <form.Field name="numero">
                                {(field) => {
                                    const bad = !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={bad}>
                                            <FieldLabel htmlFor="hab-numero">
                                                N° de habitación *
                                            </FieldLabel>
                                            <Input
                                                id="hab-numero"
                                                value={field.state.value}
                                                onBlur={field.handleBlur}
                                                onChange={(e) =>
                                                    field.handleChange(
                                                        e.target.value,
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
                            <form.Field name="tipo">
                                {(field) => (
                                    <Field>
                                        <AppSelect
                                            id="hab-tipo"
                                            label="Tipo *"
                                            value={field.state.value}
                                            onValueChange={(v) =>
                                                field.handleChange(
                                                    v as (typeof TIPOS_HABITACION)[number],
                                                )
                                            }
                                            options={TIPOS_HABITACION.map(
                                                (t) => ({
                                                    value: t,
                                                    label: humanize(t),
                                                }),
                                            )}
                                        />
                                    </Field>
                                )}
                            </form.Field>
                            <form.Field name="capacidadMaxima">
                                {(field) => {
                                    const bad = !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={bad}>
                                            <FieldLabel htmlFor="hab-capacidad">
                                                Capacidad máxima *
                                            </FieldLabel>
                                            <Input
                                                id="hab-capacidad"
                                                type="number"
                                                min={1}
                                                step={1}
                                                value={
                                                    Number.isNaN(
                                                        field.state.value,
                                                    )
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
                                                    errors={getFieldErrors(
                                                        field,
                                                    )}
                                                />
                                            )}
                                        </Field>
                                    );
                                }}
                            </form.Field>
                            <form.Field name="tarifaBase">
                                {(field) => {
                                    const bad = !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={bad}>
                                            <FieldLabel htmlFor="hab-tarifa">
                                                Tarifa base por noche (S/) *
                                            </FieldLabel>
                                            <Input
                                                id="hab-tarifa"
                                                type="number"
                                                min={0}
                                                step="0.01"
                                                value={
                                                    Number.isNaN(
                                                        field.state.value,
                                                    )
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
                                                    errors={getFieldErrors(
                                                        field,
                                                    )}
                                                />
                                            )}
                                        </Field>
                                    );
                                }}
                            </form.Field>
                            <form.Field name="piso">
                                {(field) => {
                                    const bad = !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={bad}>
                                            <FieldLabel htmlFor="hab-piso">
                                                Piso / ubicación *
                                            </FieldLabel>
                                            <Input
                                                id="hab-piso"
                                                value={field.state.value}
                                                onBlur={field.handleBlur}
                                                onChange={(e) =>
                                                    field.handleChange(
                                                        e.target.value,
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
                            {!editing && (
                                <form.Field name="estado">
                                    {(field) => (
                                        <Field>
                                            <AppSelect
                                                id="hab-estado"
                                                label="Estado inicial"
                                                value={field.state.value}
                                                onValueChange={(v) =>
                                                    field.handleChange(
                                                        v as
                                                            | "DISPONIBLE"
                                                            | "MANTENIMIENTO",
                                                    )
                                                }
                                                options={[
                                                    {
                                                        value: "DISPONIBLE",
                                                        label: "Disponible",
                                                    },
                                                    {
                                                        value: "MANTENIMIENTO",
                                                        label: "Mantenimiento",
                                                    },
                                                ]}
                                            />
                                            {field.state.value ===
                                                "MANTENIMIENTO" && (
                                                <Alert variant="warning">
                                                    <AlertIcon />
                                                    <AlertContent>
                                                        <AlertDescription>
                                                            La habitación pasará
                                                            a estado
                                                            Mantenimiento y no
                                                            estará disponible.
                                                        </AlertDescription>
                                                    </AlertContent>
                                                </Alert>
                                            )}
                                        </Field>
                                    )}
                                </form.Field>
                            )}
                        </div>
                        <form.Field name="descripcion">
                            {(field) => (
                                <Field>
                                    <FieldLabel htmlFor="hab-descripcion">
                                        Descripción
                                    </FieldLabel>
                                    <Textarea
                                        id="hab-descripcion"
                                        rows={2}
                                        value={field.state.value}
                                        onBlur={field.handleBlur}
                                        onChange={(e) =>
                                            field.handleChange(e.target.value)
                                        }
                                    />
                                    {!field.state.meta.isValid && (
                                        <FieldError
                                            errors={getFieldErrors(field)}
                                        />
                                    )}
                                </Field>
                            )}
                        </form.Field>
                        <form.Field name="observaciones">
                            {(field) => (
                                <Field>
                                    <FieldLabel htmlFor="hab-observaciones">
                                        Observaciones
                                    </FieldLabel>
                                    <Textarea
                                        id="hab-observaciones"
                                        rows={2}
                                        placeholder="Desperfectos, mantenimiento, condiciones especiales…"
                                        value={field.state.value}
                                        onBlur={field.handleBlur}
                                        onChange={(e) =>
                                            field.handleChange(e.target.value)
                                        }
                                    />
                                    {!field.state.meta.isValid && (
                                        <FieldError
                                            errors={getFieldErrors(field)}
                                        />
                                    )}
                                </Field>
                            )}
                        </form.Field>
                    </FieldGroup>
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
                                    {pending ? "Guardando…" : "Guardar"}
                                </Button>
                            )}
                        </form.Subscribe>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
