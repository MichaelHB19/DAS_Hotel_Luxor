/**
 * Semilla de BD_LUXOR.
 *   pnpm db:seed            → usuarios + habitaciones (tarifas de la entrevista TEN-0005)
 *   pnpm db:seed --demo     → además huéspedes, reservas y pagos de ejemplo (fechas relativas a hoy)
 * Las contraseñas vienen de SEED_ADMIN_PASSWORD / SEED_GERENTE_PASSWORD; si no se definen
 * se generan al azar y se imprimen una sola vez.
 */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { registrarHabitacion } from "@/core/habitacion/server/service";
import { registrarHuesped } from "@/core/huesped/server/service";
import { registrarPago } from "@/core/pago/server/service";
import { registrarCheckIn } from "@/core/reserva/server/estancia-service";
import { confirmarReserva, crearReserva } from "@/core/reserva/server/service";
import { auth } from "@/server/auth/auth";
import { db } from "@/server/drizzle/db";
import { habitaciones, user } from "@/server/drizzle/schemas";

const demo = process.argv.includes("--demo");
const iso = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

async function ensureUser(
    name: string,
    email: string,
    role: string,
    password: string,
) {
    const [exists] = await db.select().from(user).where(eq(user.email, email));
    if (exists) return exists;
    const ctx = await auth.$context;
    const u = await ctx.internalAdapter.createUser({
        name,
        email,
        emailVerified: true,
        role,
    });
    await ctx.internalAdapter.linkAccount({
        userId: u.id,
        providerId: "credential",
        accountId: u.id,
        password: await ctx.password.hash(password),
    });
    return u;
}

const pass = (env?: string) => env || randomBytes(9).toString("base64url");
const adminPass = pass(process.env.SEED_ADMIN_PASSWORD);
const gerentePass = pass(process.env.SEED_GERENTE_PASSWORD);

const admin = await ensureUser(
    "Administrador",
    process.env.SEED_ADMIN_EMAIL ?? "admin@luxor.local",
    "administrador",
    adminPass,
);
await ensureUser(
    "Gerente",
    process.env.SEED_GERENTE_EMAIL ?? "gerente@luxor.local",
    "gerente",
    gerentePass,
);
const actor = { id: admin.id, name: admin.name, role: "administrador" };

const existentes = await db.select().from(habitaciones);
if (existentes.length === 0) {
    // Tarifas de la entrevista TEN-0005: Matrimonial S/60, Doble S/90, Triple S/120, Familiar S/140.
    const plan = [
        ["101", "MATRIMONIAL", 2, 60, "1"],
        ["102", "MATRIMONIAL", 2, 60, "1"],
        ["103", "MATRIMONIAL", 2, 60, "1"],
        ["201", "DOBLE", 2, 90, "2"],
        ["202", "DOBLE", 2, 90, "2"],
        ["203", "DOBLE", 3, 90, "2"],
        ["301", "TRIPLE", 3, 120, "3"],
        ["302", "TRIPLE", 3, 120, "3"],
        ["303", "FAMILIAR", 5, 140, "3"],
        ["304", "FAMILIAR", 6, 150, "3"],
    ] as const;
    for (const [numero, tipo, capacidadMaxima, tarifaBase, piso] of plan) {
        const r = await registrarHabitacion(actor, {
            numero,
            tipo,
            capacidadMaxima,
            tarifaBase,
            piso,
            descripcion: "Cama de 2 plazas, TV con cable y baño privado",
        });
        if (!r.ok) throw new Error(`habitación ${numero}: ${r.error.code}`);
    }
    console.log(`habitaciones: ${plan.length}`);
}

if (demo) {
    const base = {
        nacionalidad: "Peruana",
        sexo: "MASCULINO" as const,
        tipoDocumento: "DNI" as const,
    };
    const gente = [
        {
            ...base,
            nombres: "Luis",
            apellidos: "Quispe Mamani",
            numDocumento: "45678901",
            telefono: "954111222",
            procedencia: "Cusco",
        },
        {
            ...base,
            nombres: "María",
            apellidos: "Flores Ccari",
            numDocumento: "40123456",
            telefono: "954333444",
            sexo: "FEMENINO" as const,
            procedencia: "Lima",
        },
        {
            ...base,
            nombres: "Carlos",
            apellidos: "Huamán Soto",
            numDocumento: "72345678",
            telefono: "954555666",
            procedencia: "Puno",
        },
        {
            ...base,
            nombres: "Ana",
            apellidos: "Rojas Delgado",
            numDocumento: "41234567",
            telefono: "954777888",
            sexo: "FEMENINO" as const,
            procedencia: "Tacna",
        },
    ];
    const hs = [];
    for (const g of gente) {
        const r = await registrarHuesped(actor, g);
        if (r.ok) hs.push(r.data);
    }
    const habs = await db
        .select()
        .from(habitaciones)
        .orderBy(habitaciones.numero);
    const get = (n: string) => habs.find((h) => h.numero === n)!.id;
    if (hs.length === gente.length) {
        const r1 = await crearReserva(actor, {
            huespedId: hs[0].id,
            habitacionId: get("201"),
            fechaIngreso: iso(0),
            fechaSalida: iso(2),
            estado: "CONFIRMADA",
            origen: "DIRECTO",
            comision: 0,
        });
        if (r1.ok) {
            await registrarCheckIn(actor, r1.data.id);
            await registrarPago(actor, {
                reservaId: r1.data.id,
                monto: 100,
                modalidadPago: "EFECTIVO",
            });
        }
        const r2 = await crearReserva(actor, {
            huespedId: hs[1].id,
            habitacionId: get("101"),
            fechaIngreso: iso(0),
            fechaSalida: iso(3),
            estado: "CONFIRMADA",
            origen: "BOOKING",
            comision: 18,
        });
        if (r2.ok)
            await registrarPago(actor, {
                reservaId: r2.data.id,
                monto: 60,
                modalidadPago: "TRANSFERENCIA",
                numOperacion: "00012345",
                entidadBancaria: "BCP",
                fechaAcreditacion: iso(0),
            });
        const r3 = await crearReserva(actor, {
            huespedId: hs[2].id,
            habitacionId: get("301"),
            fechaIngreso: iso(2),
            fechaSalida: iso(4),
            origen: "DIRECTO",
            comision: 0,
        });
        if (r3.ok) await confirmarReserva(actor, r3.data.id);
        await crearReserva(actor, {
            huespedId: hs[3].id,
            habitacionId: get("304"),
            fechaIngreso: iso(5),
            fechaSalida: iso(8),
            origen: "AIRBNB",
            comision: 40,
        });
    }
    console.log("datos de demostración creados");
}

console.log("\nUsuarios (guarde estas credenciales; no se vuelven a mostrar):");
console.log(
    `  administrador  ${process.env.SEED_ADMIN_EMAIL ?? "admin@luxor.local"}  ${process.env.SEED_ADMIN_PASSWORD ? "(contraseña de SEED_ADMIN_PASSWORD)" : adminPass}`,
);
console.log(
    `  gerente        ${process.env.SEED_GERENTE_EMAIL ?? "gerente@luxor.local"}  ${process.env.SEED_GERENTE_PASSWORD ? "(contraseña de SEED_GERENTE_PASSWORD)" : gerentePass}`,
);
process.exit(0);
