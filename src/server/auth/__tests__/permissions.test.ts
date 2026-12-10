import { describe, expect, it } from "vitest";
import { can, isRol } from "../permissions";

describe("permisos por rol", () => {
    it("el Administrador puede eliminar reportes; el Gerente no (ERR_0005)", () => {
        expect(can("administrador", "reportes.eliminar")).toBe(true);
        expect(can("gerente", "reportes.eliminar")).toBe(false);
    });
    it("el Gerente hereda el resto de capacidades del Administrador", () => {
        expect(can("gerente", "usuarios.gestionar")).toBe(true);
        expect(can("gerente", "bitacora.ver")).toBe(true);
    });
    it("un rol desconocido o ausente no puede nada", () => {
        expect(can("recepcionista", "bitacora.ver")).toBe(false);
        expect(can(null, "usuarios.gestionar")).toBe(false);
        expect(isRol("administrador")).toBe(true);
        expect(isRol("root")).toBe(false);
    });
});
