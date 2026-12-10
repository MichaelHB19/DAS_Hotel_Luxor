"use client";

import { toast } from "sonner";
import type { z } from "zod";
import { useUsuarios } from "@/core/usuario/client/hooks";
import { createUsuarioSchema } from "@/core/usuario/domain/schemas";
import { SelectField } from "@/frontend/components/arc-fields";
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

type Values = z.infer<typeof createUsuarioSchema>;
const defaultValues: Values = {
    name: "",
    email: "",
    password: "",
    rol: "gerente",
};

export function CrearUsuarioDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { useCreate } = useUsuarios();
    const crear = useCreate();
    const form = useAppForm({
        defaultValues,
        validators: { onChange: createUsuarioSchema },
        onSubmit: ({ value }) =>
            crear
                .mutateAsync(value)
                .then(() => {
                    toast.success("Usuario creado correctamente.");
                    onOpenChange(false);
                })
                .catch(() => undefined),
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nuevo usuario</DialogTitle>
                    <DialogDescription>
                        Cree una cuenta y asígnele un rol.
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.handleSubmit();
                    }}
                >
                    <FieldGroup>
                        <form.Field name="name">
                            {(field) => {
                                const invalid = !field.state.meta.isValid;
                                return (
                                    <Field data-invalid={invalid}>
                                        <FieldLabel htmlFor="u-name">
                                            Nombre
                                        </FieldLabel>
                                        <Input
                                            id="u-name"
                                            autoComplete="off"
                                            value={field.state.value}
                                            onBlur={field.handleBlur}
                                            onChange={(e) =>
                                                field.handleChange(
                                                    e.target.value,
                                                )
                                            }
                                            aria-invalid={invalid}
                                        />
                                        {invalid && (
                                            <FieldError
                                                errors={field.state.meta.errors}
                                            />
                                        )}
                                    </Field>
                                );
                            }}
                        </form.Field>
                        <form.Field name="email">
                            {(field) => {
                                const invalid = !field.state.meta.isValid;
                                return (
                                    <Field data-invalid={invalid}>
                                        <FieldLabel htmlFor="u-email">
                                            Correo
                                        </FieldLabel>
                                        <Input
                                            id="u-email"
                                            type="email"
                                            autoComplete="off"
                                            value={field.state.value}
                                            onBlur={field.handleBlur}
                                            onChange={(e) =>
                                                field.handleChange(
                                                    e.target.value,
                                                )
                                            }
                                            aria-invalid={invalid}
                                        />
                                        {invalid && (
                                            <FieldError
                                                errors={field.state.meta.errors}
                                            />
                                        )}
                                    </Field>
                                );
                            }}
                        </form.Field>
                        <form.Field name="password">
                            {(field) => {
                                const invalid = !field.state.meta.isValid;
                                return (
                                    <Field data-invalid={invalid}>
                                        <FieldLabel htmlFor="u-pass">
                                            Contraseña (mínimo 8 caracteres)
                                        </FieldLabel>
                                        <Input
                                            id="u-pass"
                                            type="password"
                                            autoComplete="new-password"
                                            value={field.state.value}
                                            onBlur={field.handleBlur}
                                            onChange={(e) =>
                                                field.handleChange(
                                                    e.target.value,
                                                )
                                            }
                                            aria-invalid={invalid}
                                        />
                                        {invalid && (
                                            <FieldError
                                                errors={field.state.meta.errors}
                                            />
                                        )}
                                    </Field>
                                );
                            }}
                        </form.Field>
                        <form.Field name="rol">
                            {(field) => (
                                <Field>
                                    <SelectField
                                        id="u-rol"
                                        label="Rol"
                                        value={field.state.value}
                                        options={[
                                            {
                                                value: "administrador",
                                                label: "Administrador",
                                            },
                                            {
                                                value: "gerente",
                                                label: "Gerente",
                                            },
                                        ]}
                                        onValueChange={(v) =>
                                            field.handleChange(
                                                v as Values["rol"],
                                            )
                                        }
                                    />
                                </Field>
                            )}
                        </form.Field>
                    </FieldGroup>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Cancelar
                        </Button>
                        <form.Subscribe
                            selector={(s) =>
                                [s.canSubmit, s.isSubmitting] as const
                            }
                        >
                            {([canSubmit, submitting]) => (
                                <Button
                                    type="submit"
                                    disabled={!canSubmit || submitting}
                                >
                                    {submitting ? "Creando…" : "Crear usuario"}
                                </Button>
                            )}
                        </form.Subscribe>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
