import { describe, expect, it } from "vitest";
import { createHabitacionSchema } from "../schemas";

const ok = {
    numero: "101",
    tipo: "DOBLE" as const,
    capacidadMaxima: 2,
    tarifaBase: 90,
    piso: "1",
};

describe("createHabitacionSchema (ESP-0005, RV_HAB_001..006)", () => {
    it("acepta una habitación válida", () =>
        expect(createHabitacionSchema.safeParse(ok).success).toBe(true));
    it("capacidad entera mayor a 0", () => {
        expect(
            createHabitacionSchema.safeParse({ ...ok, capacidadMaxima: 0 })
                .success,
        ).toBe(false);
        expect(
            createHabitacionSchema.safeParse({ ...ok, capacidadMaxima: 1.5 })
                .success,
        ).toBe(false);
    });
    it("tarifa >= 0 con máximo 2 decimales", () => {
        expect(
            createHabitacionSchema.safeParse({ ...ok, tarifaBase: -1 }).success,
        ).toBe(false);
        expect(
            createHabitacionSchema.safeParse({ ...ok, tarifaBase: 59.999 })
                .success,
        ).toBe(false);
        expect(
            createHabitacionSchema.safeParse({ ...ok, tarifaBase: 59.99 })
                .success,
        ).toBe(true);
    });
    it("N° y piso obligatorios", () => {
        expect(
            createHabitacionSchema.safeParse({ ...ok, numero: " " }).success,
        ).toBe(false);
        expect(
            createHabitacionSchema.safeParse({ ...ok, piso: "" }).success,
        ).toBe(false);
    });
});
