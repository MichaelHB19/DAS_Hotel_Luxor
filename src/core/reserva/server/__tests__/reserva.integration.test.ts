/**
 * Pruebas de integración contra PostgreSQL real (reglas transaccionales, RV_007, historial).
 * Se ejecutan solo con TEST_DATABASE_URL (BD migrada y desechable):
 *   TEST_DATABASE_URL=postgres://postgres:dev@localhost:54329/luxor_test pnpm test
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("reservas, check-in/out y pagos (BD real)", () => {
    let h: Awaited<ReturnType<typeof setup>>;

    async function setup() {
        const { db } = await import("@/server/drizzle/db");
        const s = await import("@/server/drizzle/schemas");
        const { registrarHabitacion } = await import(
            "@/core/habitacion/server/service"
        );
        const { registrarHuesped } = await import(
            "@/core/huesped/server/service"
        );
        const { crearReserva, confirmarReserva, cancelarReserva } =
            await import("../service");
        const { registrarCheckIn, registrarCheckOut } = await import(
            "../estancia-service"
        );
        const { registrarPago, eliminarPago } = await import(
            "@/core/pago/server/service"
        );
        const { eliminarHabitacion, cambiarEstadoHabitacion } = await import(
            "@/core/habitacion/server/service"
        );
        const { eliminarHuesped, historialDeHuesped } = await import(
            "@/core/huesped/server/service"
        );
        const { generarReporteFinanciero } = await import(
            "@/core/reporte/server/service"
        );
        await db.execute(
            `truncate table pagos, checkins, historial, reservas, huespedes, habitaciones, bitacora, estadisticas_historicas restart identity cascade` as never,
        );
        const [u] = await db
            .insert(s.user)
            .values({
                id: `test-${Date.now()}`,
                name: "Test",
                email: `t${Date.now()}@x.pe`,
                role: "administrador",
            })
            .returning();
        const actor = { id: u.id, name: u.name, role: "administrador" };
        const hab = async (numero: string, tarifa = 100) => {
            const r = await registrarHabitacion(actor, {
                numero,
                tipo: "DOBLE",
                capacidadMaxima: 2,
                tarifaBase: tarifa,
                piso: "1",
            });
            if (!r.ok) throw new Error(r.error.code);
            return r.data;
        };
        const hue = async (doc: string) => {
            const r = await registrarHuesped(actor, {
                tipoDocumento: "DNI",
                numDocumento: doc,
                nombres: "Ana",
                apellidos: "Prueba",
                nacionalidad: "Peruana",
                sexo: "FEMENINO",
                telefono: "999999999",
            });
            if (!r.ok) throw new Error(r.error.code);
            return r.data;
        };
        return {
            db,
            s,
            actor,
            hab,
            hue,
            crearReserva,
            confirmarReserva,
            cancelarReserva,
            registrarCheckIn,
            registrarCheckOut,
            registrarPago,
            eliminarPago,
            eliminarHabitacion,
            cambiarEstadoHabitacion,
            eliminarHuesped,
            historialDeHuesped,
            generarReporteFinanciero,
        };
    }

    const iso = (n: number) =>
        new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

    beforeAll(async () => {
        h = await setup();
    });
    afterAll(async () => {
        const { db } = await import("@/server/drizzle/db");
        await (
            db as unknown as { $client: { end: () => Promise<void> } }
        ).$client.end();
    });

    it("RV_007: 10 reservas simultáneas de la misma habitación y fechas → exactamente 1 gana (ERR_0002)", async () => {
        const habitacion = await h.hab("T1");
        const huesped = await h.hue("10000001");
        const res = await Promise.all(
            Array.from({ length: 10 }, () =>
                h.crearReserva(h.actor, {
                    huespedId: huesped.id,
                    habitacionId: habitacion.id,
                    fechaIngreso: iso(30),
                    fechaSalida: iso(32),
                    origen: "DIRECTO",
                    comision: 0,
                }),
            ),
        );
        expect(res.filter((r) => r.ok)).toHaveLength(1);
        const fallos = res
            .filter((r) => !r.ok)
            .map((r) => (r.ok ? "" : `${r.error.code}:${r.error.reason}`));
        expect(new Set(fallos)).toEqual(new Set(["CONFLICT:ERR_0002"]));
    });

    it("la BD rechaza dos reservas activas solapadas aunque se salte el servicio (EXCLUDE)", async () => {
        const habitacion = await h.hab("T2");
        const huesped = await h.hue("10000002");
        const base = {
            huespedId: huesped.id,
            habitacionId: habitacion.id,
            numNoches: 2,
            tarifaNoche: "100.00",
            importeTotal: "200.00",
            estado: "CONFIRMADA" as const,
        };
        await h.db
            .insert(h.s.reservas)
            .values({ ...base, fechaIngreso: iso(40), fechaSalida: iso(42) });
        await expect(
            h.db.insert(h.s.reservas).values({
                ...base,
                fechaIngreso: iso(41),
                fechaSalida: iso(43),
            }),
        ).rejects.toThrow();
        // Adyacentes (salida = ingreso siguiente) sí se permiten, y una cancelada no bloquea.
        await expect(
            h.db.insert(h.s.reservas).values({
                ...base,
                fechaIngreso: iso(42),
                fechaSalida: iso(44),
            }),
        ).resolves.toBeDefined();
    });

    it("flujo completo: confirmar → pago → check-in → check-out → historial y +1 visita", async () => {
        const habitacion = await h.hab("T3", 80);
        const huesped = await h.hue("10000003");
        const r = await h.crearReserva(h.actor, {
            huespedId: huesped.id,
            habitacionId: habitacion.id,
            fechaIngreso: iso(0),
            fechaSalida: iso(2),
            origen: "DIRECTO",
            comision: 0,
        });
        if (!r.ok) throw new Error(r.error.code);
        expect(r.data.importeTotal).toBe(160);
        expect((await h.registrarCheckIn(h.actor, r.data.id)).ok).toBe(false); // aún Pendiente
        await h.confirmarReserva(h.actor, r.data.id);
        const ci = await h.registrarCheckIn(h.actor, r.data.id);
        expect(ci.ok).toBe(true);
        expect((await h.db.select().from(h.s.habitaciones))[0]).toBeDefined();
        // check-out exige pago total (regla de arquitectura)
        const sinPago = await h.registrarCheckOut(h.actor, r.data.id);
        expect(!sinPago.ok && sinPago.error.reason).toBe("CHK_SALDO_PENDIENTE");
        const exc = await h.registrarPago(h.actor, {
            reservaId: r.data.id,
            monto: 500,
            modalidadPago: "EFECTIVO",
        });
        expect(!exc.ok && exc.error.reason).toBe("PAG_EXCEDE_SALDO");
        await h.registrarPago(h.actor, {
            reservaId: r.data.id,
            monto: 100,
            modalidadPago: "EFECTIVO",
        });
        await h.registrarPago(h.actor, {
            reservaId: r.data.id,
            monto: 60,
            modalidadPago: "TRANSFERENCIA",
            numOperacion: "A1",
            entidadBancaria: "BCP",
            fechaAcreditacion: iso(0),
        });
        const out = await h.registrarCheckOut(
            h.actor,
            r.data.id,
            "Sin novedades",
        );
        expect(out.ok && out.data.estado).toBe("CONCLUIDA");
        const hist = await h.historialDeHuesped(huesped.id);
        expect(hist.ok && hist.data.estadias).toHaveLength(1);
        expect(hist.ok && hist.data.huesped.frecuenciaVisitas).toBe(1);
        const [hb] = await h.db
            .select()
            .from(h.s.habitaciones)
            .where(
                (await import("drizzle-orm")).eq(
                    h.s.habitaciones.id,
                    habitacion.id,
                ),
            );
        expect(hb.estado).toBe("DISPONIBLE");
        // ERR_0008: no se elimina un pago de una reserva Concluida
        const [p] = await h.db
            .select()
            .from(h.s.pagos)
            .where(
                (await import("drizzle-orm")).eq(
                    h.s.pagos.reservaId,
                    r.data.id,
                ),
            );
        const del = await h.eliminarPago(h.actor, p.id);
        expect(!del.ok && del.error.reason).toBe("ERR_0008");
        // huésped con historial no se elimina
        const delH = await h.eliminarHuesped(h.actor, huesped.id);
        expect(!delH.ok && delH.error.reason).toBe("HUE_CON_RESERVAS");
        // reporte: ingresos 160, sin saldo
        const rep = await h.generarReporteFinanciero({
            desde: iso(-1),
            hasta: iso(1),
            estadoCuenta: "TODOS",
        });
        expect(rep.ok && rep.data.totalIngresos).toBe(160);
        expect(rep.ok && rep.data.totalPendientes).toBe(0);
    });

    it("habitación: no pasa a Mantenimiento con reservas activas ni se elimina con reservas (ERR_0004)", async () => {
        const habitacion = await h.hab("T4");
        const huesped = await h.hue("10000004");
        const r = await h.crearReserva(h.actor, {
            huespedId: huesped.id,
            habitacionId: habitacion.id,
            fechaIngreso: iso(60),
            fechaSalida: iso(61),
            origen: "DIRECTO",
            comision: 0,
        });
        expect(r.ok).toBe(true);
        const m = await h.cambiarEstadoHabitacion(
            h.actor,
            habitacion.id,
            "MANTENIMIENTO",
        );
        expect(!m.ok && m.error.reason).toBe("HAB_MANT_CON_RESERVAS");
        const d = await h.eliminarHabitacion(h.actor, habitacion.id);
        expect(!d.ok && d.error.reason).toBe("ERR_0004");
        if (r.ok) await h.cancelarReserva(h.actor, r.data.id, false);
        const m2 = await h.cambiarEstadoHabitacion(
            h.actor,
            habitacion.id,
            "MANTENIMIENTO",
        );
        expect(m2.ok).toBe(true);
        const r2 = await h.crearReserva(h.actor, {
            huespedId: huesped.id,
            habitacionId: habitacion.id,
            fechaIngreso: iso(70),
            fechaSalida: iso(71),
            origen: "DIRECTO",
            comision: 0,
        });
        expect(!r2.ok && r2.error.reason).toBe("HAB_NO_RESERVABLE");
    });
});
