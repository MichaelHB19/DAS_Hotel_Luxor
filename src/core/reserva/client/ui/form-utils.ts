/** Mapea los errores de un campo TanStack (strings o issues estándar) al formato de `FieldError`. */
export const getFieldErrors = (field: {
    state: { meta: { errors: unknown[] } };
}) =>
    field.state.meta.errors.map((e) =>
        typeof e === "string"
            ? { message: e }
            : (e as { message?: string } | undefined),
    );
