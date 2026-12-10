"use client";

import { SearchCheckIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useHuespedes } from "@/core/huesped/client/hooks";
import {
    createHuespedSchema,
    TIPOS_DOCUMENTO,
    updateHuespedSchema,
} from "@/core/huesped/domain/schemas";
import type { Huesped } from "@/core/huesped/domain/types";
import { NativeSelect } from "@/frontend/components/app/native-select";
import { humanize } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/frontend/components/ui/field";
import { Input } from "@/frontend/components/ui/input";
import { useAppForm } from "@/frontend/hooks/use-tanstack-form";

export type HuespedFormValues = {
    tipoDocumento: (typeof TIPOS_DOCUMENTO)[number];
    numDocumento: string;
    nombres: string;
    apellidos: string;
    fechaNacimiento: string;
    nacionalidad: string;
    sexo: "MASCULINO" | "FEMENINO";
    telefono: string;
    correo: string;
    procedencia: string;
};

const vacio = (s: string) => (s.trim() === "" ? null : s.trim());

export const toPayload = (v: HuespedFormValues) => ({
    tipoDocumento: v.tipoDocumento,
    numDocumento: v.numDocumento.trim(),
    nombres: v.nombres,
    apellidos: v.apellidos,
    fechaNacimiento: vacio(v.fechaNacimiento),
    nacionalidad: v.nacionalidad,
    sexo: v.sexo,
    telefono: v.telefono,
    correo: vacio(v.correo),
    procedencia: vacio(v.procedencia),
});

export const defaultsFrom = (h?: Huesped): HuespedFormValues => ({
    tipoDocumento: h?.tipoDocumento ?? "DNI",
    numDocumento: h?.numDocumento ?? "",
    nombres: h?.nombres ?? "",
    apellidos: h?.apellidos ?? "",
    fechaNacimiento: h?.fechaNacimiento ?? "",
    nacionalidad: h?.nacionalidad ?? "Peruana",
    sexo: h?.sexo ?? "MASCULINO",
    telefono: h?.telefono ?? "",
    correo: h?.correo ?? "",
    procedencia: h?.procedencia ?? "",
});

/** Valida con el esquema de dominio y devuelve errores por campo. */
const validar =
    (editing: boolean) =>
    ({ value }: { value: HuespedFormValues }) => {
        const {
            tipoDocumento: _t,
            numDocumento: _n,
            ...resto
        } = toPayload(value);
        const result = editing
            ? updateHuespedSchema.safeParse(resto)
            : createHuespedSchema.safeParse(toPayload(value));
        if (result.success) return undefined;
        const fields: Record<string, string> = {};
        for (const issue of result.error.issues) {
            const key = String(issue.path[0] ?? "");
            if (key && !fields[key]) fields[key] = issue.message;
        }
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

export function HuespedForm({
    huesped,
    pending,
    onSubmit,
    onCancel,
}: {
    huesped?: Huesped;
    pending: boolean;
    onSubmit: (values: ReturnType<typeof toPayload>) => void;
    onCancel: () => void;
}) {
    const editing = Boolean(huesped);
    const { useVerificar } = useHuespedes();
    const verificar = useVerificar();
    const [aviso, setAviso] = useState<string | null>(null);

    const form = useAppForm({
        defaultValues: defaultsFrom(huesped),
        validators: { onChange: validar(editing) },
        onSubmit: ({ value }) => onSubmit(toPayload(value)),
    });

    const verificarDocumento = async (tipo: string, num: string) => {
        const numero = num.trim();
        if (numero.length < 5) {
            toast.error("Ingrese el N° de documento (mínimo 5 caracteres).");
            return;
        }
        const items = await verificar.mutateAsync(numero);
        const existe = items.find(
            (h) => h.numDocumento === numero && h.tipoDocumento === tipo,
        );
        setAviso(
            existe
                ? `Ya existe un huésped con este documento: ${existe.apellidos}, ${existe.nombres}.`
                : "Documento disponible: no hay un huésped registrado con este tipo y número.",
        );
        if (existe)
            toast.warning(
                "Ya existe un huésped registrado con este tipo y número de documento.",
            );
    };

    const text = (
        name:
            | "nombres"
            | "apellidos"
            | "nacionalidad"
            | "telefono"
            | "correo"
            | "procedencia"
            | "fechaNacimiento",
        label: string,
        opts: {
            type?: string;
            required?: boolean;
            inputMode?: "numeric" | "email" | "text";
            max?: string;
        } = {},
    ) => (
        <form.Field name={name}>
            {(field) => {
                const hasError =
                    field.state.meta.isTouched &&
                    field.state.meta.errors.length > 0;
                return (
                    <Field data-invalid={hasError}>
                        <FieldLabel htmlFor={`hue-${name}`}>
                            {label}
                            {opts.required && " *"}
                        </FieldLabel>
                        <Input
                            id={`hue-${name}`}
                            type={opts.type ?? "text"}
                            inputMode={opts.inputMode}
                            max={opts.max}
                            value={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(e) => field.handleChange(e.target.value)}
                            aria-invalid={hasError}
                        />
                        {hasError && (
                            <FieldError
                                errors={errorsOf(field.state.meta.errors)}
                            />
                        )}
                    </Field>
                );
            }}
        </form.Field>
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
                <form.Field name="tipoDocumento">
                    {(field) => (
                        <Field>
                            <FieldLabel htmlFor="hue-tipoDocumento">
                                Tipo de documento *
                            </FieldLabel>
                            <NativeSelect
                                id="hue-tipoDocumento"
                                disabled={editing}
                                value={field.state.value}
                                onChange={(e) => {
                                    setAviso(null);
                                    field.handleChange(
                                        e.target
                                            .value as HuespedFormValues["tipoDocumento"],
                                    );
                                }}
                            >
                                {TIPOS_DOCUMENTO.map((t) => (
                                    <option key={t} value={t}>
                                        {t === "DNI" ? "DNI" : humanize(t)}
                                    </option>
                                ))}
                            </NativeSelect>
                        </Field>
                    )}
                </form.Field>
                <form.Field name="numDocumento">
                    {(field) => {
                        const hasError =
                            field.state.meta.isTouched &&
                            field.state.meta.errors.length > 0;
                        return (
                            <Field data-invalid={hasError}>
                                <FieldLabel htmlFor="hue-numDocumento">
                                    N° de documento *
                                </FieldLabel>
                                <div className="flex gap-2">
                                    <Input
                                        id="hue-numDocumento"
                                        disabled={editing}
                                        value={field.state.value}
                                        onBlur={field.handleBlur}
                                        onChange={(e) => {
                                            setAviso(null);
                                            field.handleChange(e.target.value);
                                        }}
                                        aria-invalid={hasError}
                                        aria-describedby="hue-aviso"
                                    />
                                    {!editing && (
                                        <form.Subscribe
                                            selector={(s) =>
                                                s.values.tipoDocumento
                                            }
                                        >
                                            {(tipo) => (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={
                                                        verificar.isPending
                                                    }
                                                    onClick={() =>
                                                        verificarDocumento(
                                                            tipo,
                                                            field.state.value,
                                                        )
                                                    }
                                                >
                                                    <SearchCheckIcon
                                                        aria-hidden
                                                    />{" "}
                                                    Verificar documento
                                                </Button>
                                            )}
                                        </form.Subscribe>
                                    )}
                                </div>
                                {hasError && (
                                    <FieldError
                                        errors={errorsOf(
                                            field.state.meta.errors,
                                        )}
                                    />
                                )}
                                <p
                                    id="hue-aviso"
                                    role="status"
                                    className="text-muted-foreground text-sm"
                                >
                                    {aviso}
                                </p>
                            </Field>
                        );
                    }}
                </form.Field>
                {text("nombres", "Nombres", { required: true })}
                {text("apellidos", "Apellidos", { required: true })}
                {text("fechaNacimiento", "Fecha de nacimiento", {
                    type: "date",
                    max: new Date(Date.now() - 86_400_000)
                        .toISOString()
                        .slice(0, 10),
                })}
                {text("nacionalidad", "Nacionalidad", { required: true })}
                <form.Field name="sexo">
                    {(field) => (
                        <Field>
                            <FieldLabel htmlFor="hue-sexo">Sexo *</FieldLabel>
                            <NativeSelect
                                id="hue-sexo"
                                value={field.state.value}
                                onChange={(e) =>
                                    field.handleChange(
                                        e.target
                                            .value as HuespedFormValues["sexo"],
                                    )
                                }
                            >
                                <option value="MASCULINO">Masculino</option>
                                <option value="FEMENINO">Femenino</option>
                            </NativeSelect>
                        </Field>
                    )}
                </form.Field>
                {text("telefono", "Teléfono", {
                    required: true,
                    inputMode: "numeric",
                })}
                {text("correo", "Correo electrónico", {
                    type: "email",
                    inputMode: "email",
                })}
                {text("procedencia", "Procedencia")}
            </FieldGroup>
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
                          : "Registrar huésped"}
                </Button>
            </div>
        </form>
    );
}
