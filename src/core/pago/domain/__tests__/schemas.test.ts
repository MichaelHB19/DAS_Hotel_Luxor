import { describe, expect, it } from "vitest";
import { createPagoSchema } from "../schemas";

const base = { reservaId: "r1", monto: 50, modalidadPago: "EFECTIVO" as const };

describe("createPagoSchema (ESP-0025)", () => {
    it("acepta efectivo sin datos bancarios", () => {
        expect(createPagoSchema.safeParse(base).success).toBe(true);
    });
    it("rechaza monto <= 0 y más de 2 decimales", () => {
        expect(createPagoSchema.safeParse({ ...base, monto: 0 }).success).toBe(
            false,
        );
        expect(
            createPagoSchema.safeParse({ ...base, monto: 10.123 }).success,
        ).toBe(false);
    });
    it("la transferencia exige N° de operación, entidad y fecha de acreditación", () => {
        const r = createPagoSchema.safeParse({
            ...base,
            modalidadPago: "TRANSFERENCIA",
        });
        expect(r.success).toBe(false);
        const paths = r.error?.issues.map((i) => i.path[0]);
        expect(paths).toEqual(
            expect.arrayContaining([
                "numOperacion",
                "entidadBancaria",
                "fechaAcreditacion",
            ]),
        );
        expect(
            createPagoSchema.safeParse({
                ...base,
                modalidadPago: "TRANSFERENCIA",
                numOperacion: "123",
                entidadBancaria: "BCP",
                fechaAcreditacion: "2026-12-01",
            }).success,
        ).toBe(true);
    });
    it("no admite tarjeta ni pasarelas", () => {
        expect(
            createPagoSchema.safeParse({ ...base, modalidadPago: "TARJETA" })
                .success,
        ).toBe(false);
    });
});
