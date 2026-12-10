import { sql } from "drizzle-orm";
import {
    check,
    date,
    index,
    integer,
    numeric,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

/**
 * BD_LUXOR: modelo de datos de la Vista Lógica V01.01 (DAS 2026-B).
 * Enumeraciones = VARCHAR+CHECK en el documento; aquí son enums de Postgres.
 */
export const estadoReserva = pgEnum("estado_reserva", [
    "PENDIENTE",
    "CONFIRMADA",
    "CANCELADA",
    "CONCLUIDA",
]);
export const estadoHabitacion = pgEnum("estado_habitacion", [
    "DISPONIBLE",
    "RESERVADA",
    "OCUPADA",
    "MANTENIMIENTO",
]);
export const tipoHabitacion = pgEnum("tipo_habitacion", [
    "SIMPLE",
    "MATRIMONIAL",
    "DOBLE",
    "TRIPLE",
    "FAMILIAR",
    "SUITE",
]);
export const modalidadPago = pgEnum("modalidad_pago", [
    "EFECTIVO",
    "TRANSFERENCIA",
]);
export const tipoDocumento = pgEnum("tipo_documento", [
    "DNI",
    "PASAPORTE",
    "CARNE_EXTRANJERIA",
]);
export const sexo = pgEnum("sexo", ["MASCULINO", "FEMENINO"]);
export const origenReserva = pgEnum("origen_reserva", [
    "DIRECTO",
    "BOOKING",
    "AIRBNB",
]);

const id = () =>
    text("id")
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at").defaultNow().notNull();
const updatedAt = () =>
    timestamp("updated_at")
        .defaultNow()
        .$onUpdate(() => new Date())
        .notNull();

export const huespedes = pgTable(
    "huespedes",
    {
        id: id(),
        tipoDocumento: tipoDocumento("tipo_documento").notNull(),
        numDocumento: text("num_documento").notNull(),
        nombres: text("nombres").notNull(),
        apellidos: text("apellidos").notNull(),
        fechaNacimiento: date("fecha_nacimiento", { mode: "string" }),
        nacionalidad: text("nacionalidad").notNull(),
        sexo: sexo("sexo").notNull(),
        telefono: text("telefono").notNull(),
        correo: text("correo"),
        procedencia: text("procedencia"),
        frecuenciaVisitas: integer("frecuencia_visitas").default(0).notNull(),
        createdAt: createdAt(),
        updatedAt: updatedAt(),
    },
    (t) => [
        uniqueIndex("huespedes_documento_uq").on(
            t.tipoDocumento,
            t.numDocumento,
        ),
        index("huespedes_apellidos_idx").on(t.apellidos),
        check("huespedes_nombres_ck", sql`length(trim(${t.nombres})) > 0`),
    ],
);

export const habitaciones = pgTable(
    "habitaciones",
    {
        id: id(),
        numero: text("numero").notNull().unique(),
        tipo: tipoHabitacion("tipo").notNull(),
        capacidadMaxima: integer("capacidad_maxima").notNull(),
        tarifaBase: numeric("tarifa_base", {
            precision: 10,
            scale: 2,
        }).notNull(),
        piso: text("piso").notNull(),
        estado: estadoHabitacion("estado").default("DISPONIBLE").notNull(),
        descripcion: text("descripcion"),
        observaciones: text("observaciones"),
        createdAt: createdAt(),
        updatedAt: updatedAt(),
    },
    (t) => [
        check("habitaciones_capacidad_ck", sql`${t.capacidadMaxima} > 0`),
        check("habitaciones_tarifa_ck", sql`${t.tarifaBase} >= 0`),
        index("habitaciones_estado_idx").on(t.estado),
    ],
);

/**
 * La regla de no-solapamiento (RV_007) la fija además la migración
 * `0001_reservas_exclusion.sql` con un EXCLUDE por rango de fechas.
 */
export const reservas = pgTable(
    "reservas",
    {
        id: id(),
        huespedId: text("huesped_id")
            .notNull()
            .references(() => huespedes.id, { onDelete: "restrict" }),
        habitacionId: text("habitacion_id")
            .notNull()
            .references(() => habitaciones.id, { onDelete: "restrict" }),
        fechaIngreso: date("fecha_ingreso", { mode: "string" }).notNull(),
        fechaSalida: date("fecha_salida", { mode: "string" }).notNull(),
        numNoches: integer("num_noches").notNull(),
        tarifaNoche: numeric("tarifa_noche", {
            precision: 10,
            scale: 2,
        }).notNull(),
        importeTotal: numeric("importe_total", {
            precision: 12,
            scale: 2,
        }).notNull(),
        estado: estadoReserva("estado").default("PENDIENTE").notNull(),
        origen: origenReserva("origen").default("DIRECTO").notNull(),
        comision: numeric("comision", { precision: 10, scale: 2 })
            .default("0")
            .notNull(),
        fechaCancelacion: timestamp("fecha_cancelacion"),
        creadoPor: text("creado_por").references(() => user.id, {
            onDelete: "set null",
        }),
        createdAt: createdAt(),
        updatedAt: updatedAt(),
    },
    (t) => [
        check("reservas_fechas_ck", sql`${t.fechaSalida} > ${t.fechaIngreso}`),
        check(
            "reservas_importe_ck",
            sql`${t.importeTotal} = ${t.numNoches} * ${t.tarifaNoche}`,
        ),
        index("reservas_huesped_idx").on(t.huespedId, t.fechaIngreso),
        index("reservas_habitacion_idx").on(t.habitacionId, t.estado),
        index("reservas_estado_idx").on(t.estado),
    ],
);

export const checkins = pgTable(
    "checkins",
    {
        id: id(),
        reservaId: text("reserva_id")
            .notNull()
            .unique()
            .references(() => reservas.id, { onDelete: "restrict" }),
        fechaHoraIngreso: timestamp("fecha_hora_ingreso")
            .defaultNow()
            .notNull(),
        fechaHoraSalida: timestamp("fecha_hora_salida"),
        registradoPor: text("registrado_por").references(() => user.id, {
            onDelete: "set null",
        }),
    },
    (t) => [
        check(
            "checkins_salida_ck",
            sql`${t.fechaHoraSalida} is null or ${t.fechaHoraSalida} >= ${t.fechaHoraIngreso}`,
        ),
    ],
);

export const pagos = pgTable(
    "pagos",
    {
        id: id(),
        reservaId: text("reserva_id")
            .notNull()
            .references(() => reservas.id, { onDelete: "cascade" }),
        fecha: date("fecha", { mode: "string" }).notNull(),
        monto: numeric("monto", { precision: 12, scale: 2 }).notNull(),
        modalidadPago: modalidadPago("modalidad_pago").notNull(),
        numOperacion: text("num_operacion"),
        entidadBancaria: text("entidad_bancaria"),
        fechaAcreditacion: date("fecha_acreditacion", { mode: "string" }),
        responsable: text("responsable").notNull(),
        createdAt: createdAt(),
        updatedAt: updatedAt(),
    },
    (t) => [
        check("pagos_monto_ck", sql`${t.monto} > 0`),
        check(
            "pagos_transferencia_ck",
            sql`${t.modalidadPago} <> 'TRANSFERENCIA' or (${t.numOperacion} is not null and ${t.entidadBancaria} is not null and ${t.fechaAcreditacion} is not null)`,
        ),
        index("pagos_reserva_idx").on(t.reservaId),
        index("pagos_fecha_idx").on(t.fecha),
    ],
);

/** TAB_HISTORIAL: una estadía por check-out. Inmutable (ESP-0022). */
export const historial = pgTable(
    "historial",
    {
        id: id(),
        huespedId: text("huesped_id")
            .notNull()
            .references(() => huespedes.id, { onDelete: "restrict" }),
        reservaId: text("reserva_id")
            .notNull()
            .unique()
            .references(() => reservas.id, { onDelete: "restrict" }),
        fechaIngreso: date("fecha_ingreso", { mode: "string" }).notNull(),
        fechaSalida: date("fecha_salida", { mode: "string" }).notNull(),
        tipoHabitacion: text("tipo_habitacion").notNull(),
        observaciones: text("observaciones"),
        createdAt: createdAt(),
    },
    (t) => [
        check(
            "historial_fechas_ck",
            sql`${t.fechaSalida} >= ${t.fechaIngreso}`,
        ),
        index("historial_huesped_idx").on(t.huespedId, t.fechaIngreso),
    ],
);

export const estadisticasHistoricas = pgTable("estadisticas_historicas", {
    id: id(),
    periodo: text("periodo").notNull().unique(),
    tasaOcupacion: numeric("tasa_ocupacion", {
        precision: 5,
        scale: 2,
    }).notNull(),
    ingresos: numeric("ingresos", { precision: 14, scale: 2 }).notNull(),
    totalHuespedes: integer("total_huespedes").notNull(),
    generadoPor: text("generado_por").references(() => user.id, {
        onDelete: "set null",
    }),
    createdAt: createdAt(),
});

/**
 * Auditoría transversal (Seguridad, respaldo, auditoría y mensajería): quién
 * hizo qué. No es un módulo de negocio ni una tabla TAB_* de las 8 oficiales.
 */
export const bitacora = pgTable(
    "bitacora",
    {
        id: id(),
        userId: text("user_id").references(() => user.id, {
            onDelete: "set null",
        }),
        usuario: text("usuario").notNull(),
        accion: text("accion").notNull(),
        entidad: text("entidad"),
        entidadId: text("entidad_id"),
        detalle: text("detalle"),
        createdAt: createdAt(),
    },
    (t) => [index("bitacora_fecha_idx").on(t.createdAt)],
);

export type HuespedRow = typeof huespedes.$inferSelect;
export type HabitacionRow = typeof habitaciones.$inferSelect;
export type ReservaRow = typeof reservas.$inferSelect;
export type CheckinRow = typeof checkins.$inferSelect;
export type PagoRow = typeof pagos.$inferSelect;
export type HistorialRow = typeof historial.$inferSelect;
export type EstadisticaRow = typeof estadisticasHistoricas.$inferSelect;
export type BitacoraRow = typeof bitacora.$inferSelect;
