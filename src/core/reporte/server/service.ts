import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { diffDays, todayISO } from "@/core/common/pagination";
import type {
    estadisticasSchema,
    filaReporteSchema,
    panelSchema,
    registroHistoricoSchema,
    reporteFinancieroSchema,
    reporteQuerySchema,
} from "@/core/reporte/domain/schemas";
import { can } from "@/server/auth/permissions";
import { type Actor, registrarBitacora } from "@/server/common/bitacora";
import {
    AppErrors,
    type AsyncAppResult,
    err,
    ok,
} from "@/server/common/responses";
import { db } from "@/server/drizzle/db";
import { estadisticasHistoricas } from "@/server/drizzle/schemas";

type Query = z.infer<typeof reporteQuerySchema>;
type Fila = z.infer<typeof filaReporteSchema>;
type ReporteFinanciero = z.infer<typeof reporteFinancieroSchema>;
type Estadisticas = z.infer<typeof estadisticasSchema>;
type Panel = z.infer<typeof panelSchema>;
type Registro = z.infer<typeof registroHistoricoSchema>;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Reporte financiero (ESP-0009/0010): ingresos, saldos pendientes y transacciones del rango. */
export async function generarReporteFinanciero(
    q: Query,
): AsyncAppResult<ReporteFinanciero> {
    if (q.hasta < q.desde)
        return err(
            AppErrors.invalidQuery({
                targets: ["hasta"],
                reason: "REP_RANGO_INVALIDO",
            }),
        );
    try {
        const { rows } = await db.execute(sql`
            with pg as (
                select reserva_id, sum(monto) as pagado_rango, count(*) as n
                from pagos
                where fecha between ${q.desde} and ${q.hasta}
                  ${q.modalidad ? sql`and modalidad_pago = ${q.modalidad}` : sql``}
                group by reserva_id
            )
            select r.id as reserva_id,
                   hu.nombres || ' ' || hu.apellidos as huesped,
                   hb.numero as habitacion,
                   r.fecha_ingreso::text as fecha_ingreso,
                   r.importe_total as importe_total,
                   coalesce(pg.pagado_rango, 0) as pagado_rango,
                   coalesce((select sum(monto) from pagos where reserva_id = r.id), 0) as pagado_total,
                   coalesce(pg.n, 0) as n
            from reservas r
            join huespedes hu on hu.id = r.huesped_id
            join habitaciones hb on hb.id = r.habitacion_id
            left join pg on pg.reserva_id = r.id
            where r.estado <> 'CANCELADA'
              and (pg.reserva_id is not null
                   ${q.modalidad ? sql`` : sql`or r.fecha_ingreso between ${q.desde} and ${q.hasta}`})
            order by r.fecha_ingreso desc, hu.apellidos
        `);
        let filas: Fila[] = rows.map((x) => {
            const importe = Number(x.importe_total);
            const pagadoTotal = Number(x.pagado_total);
            const saldo = r2(importe - pagadoTotal);
            return {
                reservaId: String(x.reserva_id),
                huesped: String(x.huesped),
                habitacion: String(x.habitacion),
                fechaIngreso: String(x.fecha_ingreso),
                importeTotal: importe,
                pagadoEnRango: Number(x.pagado_rango),
                pagadoTotal,
                saldoPendiente: saldo,
                estadoCuenta: saldo > 0 ? "PENDIENTE" : "PAGADO",
                numPagos: Number(x.n),
            };
        });
        if (q.estadoCuenta !== "TODOS")
            filas = filas.filter((f) => f.estadoCuenta === q.estadoCuenta);
        const totalIngresos = r2(
            filas.reduce((a, f) => a + f.pagadoEnRango, 0),
        );
        const totalPendientes = r2(
            filas
                .filter((f) => f.estadoCuenta === "PENDIENTE")
                .reduce((a, f) => a + f.saldoPendiente, 0),
        );
        const mod = await db.execute(sql`
            select modalidad_pago as modalidad, sum(monto) as total, count(*) as n from pagos
            where fecha between ${q.desde} and ${q.hasta} ${q.modalidad ? sql`and modalidad_pago = ${q.modalidad}` : sql``}
            group by modalidad_pago order by modalidad_pago`);
        return ok({
            desde: q.desde,
            hasta: q.hasta,
            filas,
            totalIngresos,
            totalPendientes,
            totalTransacciones: filas.reduce((a, f) => a + f.numPagos, 0),
            porModalidad: mod.rows.map((m) => ({
                modalidad: m.modalidad as "EFECTIVO" | "TRANSFERENCIA",
                total: Number(m.total),
                n: Number(m.n),
            })),
            sinResultados: filas.length === 0,
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

const csvCell = (v: string | number) => {
    const s = String(v);
    // Evita inyección de fórmulas al abrir en Excel.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n;]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** Exportar reporte (ESP-0011): CSV compatible con Excel (BOM UTF-8). */
export async function exportarReporteCsv(
    actor: Actor,
    q: Query,
): AsyncAppResult<string> {
    const r = await generarReporteFinanciero(q);
    if (!r.ok) return r;
    const head = [
        "Reserva",
        "Huésped",
        "Habitación",
        "Ingreso",
        "Importe total",
        "Pagado en rango",
        "Pagado total",
        "Saldo",
        "Estado de cuenta",
        "Pagos",
    ];
    const lines = [
        head,
        ...r.data.filas.map((f) => [
            f.reservaId,
            f.huesped,
            f.habitacion,
            f.fechaIngreso,
            f.importeTotal,
            f.pagadoEnRango,
            f.pagadoTotal,
            f.saldoPendiente,
            f.estadoCuenta,
            f.numPagos,
        ]),
    ];
    lines.push(
        [],
        ["Total ingresos", r.data.totalIngresos],
        ["Total pendientes", r.data.totalPendientes],
        ["Transacciones", r.data.totalTransacciones],
    );
    await registrarBitacora(actor, "reporte.exportar", "reporte", undefined, q);
    return ok(`﻿${lines.map((l) => l.map(csvCell).join(",")).join("\r\n")}\r\n`);
}

/** ESP-0012: solo el Administrador puede eliminar un reporte (ERR_0005). Queda en bitácora. */
export async function eliminarReporte(
    actor: Actor,
    q: Query,
): AsyncAppResult<{ eliminado: true }> {
    if (!can(actor.role, "reportes.eliminar"))
        return err(AppErrors.forbidden("ERR_0005"));
    await registrarBitacora(actor, "reporte.eliminar", "reporte", undefined, q);
    return ok({ eliminado: true });
}

// ---------------- Estadísticas ----------------
const bounds = (periodo: string) => {
    const [y, m] = periodo.split("-").map(Number);
    const ini = `${periodo}-01`;
    const dias = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
        ini,
        fin: `${periodo}-${String(dias).padStart(2, "0")}`,
        dias,
        y,
        m,
    };
};
const prevPeriodo = (periodo: string) => {
    const [y, m] = periodo.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 2, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

async function kpis(periodo: string) {
    const { ini, fin, dias } = bounds(periodo);
    const [{ total }] = (
        await db.execute(sql`select count(*)::int as total from habitaciones`)
    ).rows as { total: number }[];
    const noches = (
        await db.execute(sql`
            select coalesce(sum(greatest(0, least(fecha_salida, (${fin}::date + 1)) - greatest(fecha_ingreso, ${ini}::date))), 0)::int as n,
                   count(distinct huesped_id)::int as h
            from reservas
            where estado in ('CONFIRMADA','CONCLUIDA') and fecha_ingreso <= ${fin}::date and fecha_salida > ${ini}::date`)
    ).rows[0] as { n: number; h: number };
    const [{ s }] = (
        await db.execute(
            sql`select coalesce(sum(monto), 0)::float as s from pagos where fecha between ${ini} and ${fin}`,
        )
    ).rows as { s: number }[];
    const cap = total * dias;
    return {
        ocupacion: cap ? r2((noches.n / cap) * 100) : 0,
        ingresos: r2(Number(s)),
        huespedes: noches.h,
        nochesOcupadas: noches.n,
    };
}
const variacion = (a: number, b: number) =>
    b === 0 ? null : r2(((a - b) / b) * 100);

/** Estadísticas operativas (ESP-0013/0014): KPIs, comparativa con el periodo anterior y series. */
export async function consultarEstadisticas(
    periodo: string,
): AsyncAppResult<Estadisticas> {
    try {
        const actual = await kpis(periodo);
        const anterior = await kpis(prevPeriodo(periodo));
        const { ini, fin, dias, y } = bounds(periodo);
        const [{ total }] = (
            await db.execute(
                sql`select count(*)::int as total from habitaciones`,
            )
        ).rows as { total: number }[];
        const semanas = [];
        for (let s = 0; s * 7 < dias; s++) {
            const a = s * 7 + 1;
            const b = Math.min(dias, a + 6);
            const i = `${periodo}-${String(a).padStart(2, "0")}`;
            const f = `${periodo}-${String(b).padStart(2, "0")}`;
            const n = (
                await db.execute(sql`select coalesce(sum(greatest(0, least(fecha_salida, (${f}::date + 1)) - greatest(fecha_ingreso, ${i}::date))), 0)::int as n
                    from reservas where estado in ('CONFIRMADA','CONCLUIDA') and fecha_ingreso <= ${f}::date and fecha_salida > ${i}::date`)
            ).rows[0] as { n: number };
            const cap = total * (b - a + 1);
            semanas.push({
                semana: `Sem ${s + 1}`,
                ocupacion: cap ? r2((n.n / cap) * 100) : 0,
            });
        }
        const meses = (
            await db.execute(
                sql`select to_char(fecha, 'MM') as mes, sum(monto)::float as s from pagos where fecha between ${`${y}-01-01`} and ${`${y}-12-31`} group by 1 order by 1`,
            )
        ).rows as { mes: string; s: number }[];
        const porMes = new Map(meses.map((m) => [m.mes, m.s]));
        const reg = await db
            .select({ id: estadisticasHistoricas.id })
            .from(estadisticasHistoricas)
            .where(eq(estadisticasHistoricas.periodo, periodo));
        void ini;
        void fin;
        return ok({
            periodo,
            sinDatos: actual.nochesOcupadas === 0 && actual.ingresos === 0,
            actual,
            anterior,
            variacion: {
                ocupacion: variacion(actual.ocupacion, anterior.ocupacion),
                ingresos: variacion(actual.ingresos, anterior.ingresos),
                huespedes: variacion(actual.huespedes, anterior.huespedes),
            },
            ocupacionSemanal: semanas,
            ingresosMensuales: Array.from({ length: 12 }, (_, i) => {
                const mm = String(i + 1).padStart(2, "0");
                return { mes: mm, ingresos: r2(porMes.get(mm) ?? 0) };
            }),
            registrado: reg.length > 0,
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

/** ESP-0013: persiste el cierre del periodo en TAB_ESTADISTICAS_HISTORICAS (idempotente por periodo). */
export async function generarEstadisticas(
    actor: Actor,
    periodo: string,
): AsyncAppResult<Registro> {
    try {
        const k = await kpis(periodo);
        const [row] = await db
            .insert(estadisticasHistoricas)
            .values({
                periodo,
                tasaOcupacion: k.ocupacion.toFixed(2),
                ingresos: k.ingresos.toFixed(2),
                totalHuespedes: k.huespedes,
                generadoPor: actor.id,
            })
            .onConflictDoUpdate({
                target: estadisticasHistoricas.periodo,
                set: {
                    tasaOcupacion: k.ocupacion.toFixed(2),
                    ingresos: k.ingresos.toFixed(2),
                    totalHuespedes: k.huespedes,
                    generadoPor: actor.id,
                },
            })
            .returning();
        await registrarBitacora(
            actor,
            "estadisticas.generar",
            "estadisticas",
            row.id,
            periodo,
        );
        return ok(toRegistro(row));
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

const toRegistro = (
    r: typeof estadisticasHistoricas.$inferSelect,
): Registro => ({
    id: r.id,
    periodo: r.periodo,
    tasaOcupacion: Number(r.tasaOcupacion),
    ingresos: Number(r.ingresos),
    totalHuespedes: r.totalHuespedes,
    createdAt: r.createdAt.toISOString(),
});

export async function listarRegistrosHistoricos(): AsyncAppResult<Registro[]> {
    try {
        const rows = await db
            .select()
            .from(estadisticasHistoricas)
            .orderBy(desc(estadisticasHistoricas.periodo));
        return ok(rows.map(toRegistro));
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

/** ESP-0016: eliminación permanente del registro histórico de un periodo. */
export async function eliminarRegistroHistorico(
    actor: Actor,
    periodo: string,
): AsyncAppResult<{ periodo: string }> {
    try {
        const del = await db
            .delete(estadisticasHistoricas)
            .where(eq(estadisticasHistoricas.periodo, periodo))
            .returning({ id: estadisticasHistoricas.id });
        if (!del.length)
            return err(AppErrors.notFound({ targets: ["periodo"] }));
        await registrarBitacora(
            actor,
            "estadisticas.eliminar",
            "estadisticas",
            del[0].id,
            periodo,
        );
        return ok({ periodo });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

// ---------------- Panel de control (WIR_0002) ----------------
export async function panelDeControl(): AsyncAppResult<Panel> {
    try {
        const hoy = todayISO();
        const mes = hoy.slice(0, 7);
        const h = (
            await db.execute(sql`select
              count(*)::int total,
              count(*) filter (where estado = 'DISPONIBLE')::int disponibles,
              count(*) filter (where estado = 'RESERVADA')::int reservadas,
              count(*) filter (where estado = 'OCUPADA')::int ocupadas,
              count(*) filter (where estado = 'MANTENIMIENTO')::int mantenimiento from habitaciones`)
        ).rows[0] as Record<string, number>;
        const q = (
            await db.execute(sql`select
              (select count(*)::int from reservas where fecha_ingreso = ${hoy} and estado in ('PENDIENTE','CONFIRMADA')) entradas,
              (select count(*)::int from checkins c join reservas r on r.id = c.reserva_id where c.fecha_hora_salida is null and r.fecha_salida = ${hoy}) salidas,
              (select coalesce(sum(monto),0)::float from pagos where fecha = ${hoy}) ing_hoy,
              (select coalesce(sum(monto),0)::float from pagos where fecha between ${`${mes}-01`} and ${`${mes}-31`}) ing_mes,
              (select coalesce(sum(monto),0)::float from pagos) acumulado,
              (select coalesce(sum(r.importe_total - coalesce((select sum(monto) from pagos where reserva_id = r.id),0)),0)::float
                 from reservas r where r.estado in ('CONFIRMADA','CONCLUIDA')) pendientes`)
        ).rows[0] as Record<string, number>;
        const prox =
            await db.execute(sql`select r.id, hu.nombres || ' ' || hu.apellidos as huesped, hb.numero, r.fecha_ingreso::text as fecha_ingreso, r.estado
            from reservas r join huespedes hu on hu.id = r.huesped_id join habitaciones hb on hb.id = r.habitacion_id
            where r.estado in ('PENDIENTE','CONFIRMADA') and r.fecha_ingreso >= ${hoy} and not exists (select 1 from checkins c where c.reserva_id = r.id)
            order by r.fecha_ingreso, hb.numero limit 8`);
        return ok({
            fecha: hoy,
            habitaciones: {
                total: h.total,
                disponibles: h.disponibles,
                reservadas: h.reservadas,
                ocupadas: h.ocupadas,
                mantenimiento: h.mantenimiento,
            },
            ocupacion: h.total ? r2((h.ocupadas / h.total) * 100) : 0,
            entradasHoy: q.entradas,
            salidasHoy: q.salidas,
            ingresosHoy: r2(q.ing_hoy),
            ingresosMes: r2(q.ing_mes),
            dineroAcumulado: r2(q.acumulado),
            cuentasPendientes: r2(q.pendientes),
            proximasEntradas: prox.rows.map((p) => ({
                reservaId: String(p.id),
                huesped: String(p.huesped),
                habitacion: String(p.numero),
                fechaIngreso: String(p.fecha_ingreso),
                estado: String(p.estado),
            })),
        });
    } catch (cause) {
        return err(AppErrors.unexpected(cause));
    }
}

void diffDays;
