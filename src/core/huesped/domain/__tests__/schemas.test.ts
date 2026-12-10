import { describe, expect, it } from "vitest";
import { createHuespedSchema, updateHuespedSchema } from "../schemas";

const ok = {
    tipoDocumento: "DNI" as const,
    numDocumento: "45678901",
    nombres: "María José",
    apellidos: "Quispe Ñahui",
    nacionalidad: "Peruana",
    sexo: "FEMENINO" as const,
    telefono: "954111222",
};

describe("createHuespedSchema (ESP-0017)", () => {
    it("acepta nombres con tildes y ñ", () =>
        expect(createHuespedSchema.safeParse(ok).success).toBe(true));
    it("el DNI tiene 8 dígitos; el pasaporte no", () => {
        expect(
            createHuespedSchema.safeParse({ ...ok, numDocumento: "1234" })
                .success,
        ).toBe(false);
        expect(
            createHuespedSchema.safeParse({
                ...ok,
                tipoDocumento: "PASAPORTE",
                numDocumento: "AB123456",
            }).success,
        ).toBe(true);
    });
    it("nombres solo letras; teléfono de 9 dígitos; correo opcional pero válido", () => {
        expect(
            createHuespedSchema.safeParse({ ...ok, nombres: "Juan3" }).success,
        ).toBe(false);
        expect(
            createHuespedSchema.safeParse({ ...ok, telefono: "12345" }).success,
        ).toBe(false);
        expect(
            createHuespedSchema.safeParse({ ...ok, correo: "no-es-correo" })
                .success,
        ).toBe(false);
        expect(
            createHuespedSchema.safeParse({ ...ok, correo: "a@b.pe" }).success,
        ).toBe(true);
    });
    it("la fecha de nacimiento debe ser anterior a hoy", () => {
        expect(
            createHuespedSchema.safeParse({
                ...ok,
                fechaNacimiento: "2999-01-01",
            }).success,
        ).toBe(false);
        expect(
            createHuespedSchema.safeParse({
                ...ok,
                fechaNacimiento: "1990-05-01",
            }).success,
        ).toBe(true);
    });
});

describe("updateHuespedSchema (ESP-0019)", () => {
    it("el tipo y número de documento no se editan: se ignoran", () => {
        const r = updateHuespedSchema.parse({
            numDocumento: "99999999",
            nombres: "Ana",
        } as never);
        expect(r).toEqual({ nombres: "Ana" });
    });
});
