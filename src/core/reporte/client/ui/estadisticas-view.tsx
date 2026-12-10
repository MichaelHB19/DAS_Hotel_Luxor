"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useReportes } from "@/core/reporte/client/hooks";
import { periodoSchema } from "@/core/reporte/domain/schemas";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { PageHeader } from "@/frontend/components/app/page-header";
import { Button } from "@/frontend/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/frontend/components/ui/card";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { Skeleton } from "@/frontend/components/ui/skeleton";
import { formatMoney } from "@/frontend/lib/format";

const mesActual = () => new Date().toISOString().slice(0, 7);

function Variacion({ value }: { value: number | null | undefined }) {
    if (value === null || value === undefined)
        return (
            <span className="text-muted-foreground text-xs">
                Sin periodo anterior
            </span>
        );
    const up = value >= 0;
    return (
        <span
            className={
                up
                    ? "text-emerald-700 text-xs dark:text-emerald-400"
                    : "text-rose-700 text-xs dark:text-rose-400"
            }
        >
            {up ? "▲" : "▼"} {Math.abs(value).toFixed(1)} % vs periodo anterior
        </span>
    );
}

function Kpi({
    title,
    value,
    variacion,
}: {
    title: string;
    value?: string;
    variacion?: number | null;
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="font-medium text-muted-foreground text-sm">
                    {title}
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1">
                {value === undefined ? (
                    <Skeleton className="h-8 w-24" />
                ) : (
                    <span className="font-semibold text-2xl">{value}</span>
                )}
                {value !== undefined && variacion !== undefined && (
                    <Variacion value={variacion} />
                )}
            </CardContent>
        </Card>
    );
}

/** Gráfico de barras en SVG con tabla alternativa accesible. */
function BarChart({
    title,
    data,
    format,
    unit,
}: {
    title: string;
    data: { label: string; value: number }[];
    format: (n: number) => string;
    unit: string;
}) {
    const max = Math.max(1, ...data.map((d) => d.value));
    const W = 480;
    const H = 180;
    const pad = 24;
    const slot = data.length ? (W - pad * 2) / data.length : 0;
    const barW = Math.min(40, slot * 0.6);
    const [verTabla, setVerTabla] = useState(false);
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent>
                {data.length === 0 ? (
                    <p className="text-muted-foreground text-sm">Sin datos.</p>
                ) : (
                    <>
                        <svg
                            viewBox={`0 0 ${W} ${H + 24}`}
                            role="img"
                            aria-label={`${title}. ${data.map((d) => `${d.label}: ${format(d.value)}`).join(", ")}`}
                            className="w-full"
                        >
                            <line
                                x1={pad}
                                y1={H}
                                x2={W - pad}
                                y2={H}
                                className="stroke-border"
                            />
                            {data.map((d, i) => {
                                const h = (d.value / max) * (H - 24);
                                const x = pad + slot * i + (slot - barW) / 2;
                                return (
                                    <g key={d.label}>
                                        <title>{`${d.label}: ${format(d.value)}`}</title>
                                        <rect
                                            x={x}
                                            y={H - h}
                                            width={barW}
                                            height={h}
                                            rx={3}
                                            className="fill-primary"
                                        />
                                        <text
                                            x={x + barW / 2}
                                            y={H - h - 4}
                                            textAnchor="middle"
                                            className="fill-foreground text-[10px]"
                                        >
                                            {format(d.value)}
                                        </text>
                                        <text
                                            x={x + barW / 2}
                                            y={H + 14}
                                            textAnchor="middle"
                                            className="fill-muted-foreground text-[10px]"
                                        >
                                            {d.label}
                                        </text>
                                    </g>
                                );
                            })}
                        </svg>
                        <Button
                            variant="link"
                            size="sm"
                            className="px-0"
                            aria-expanded={verTabla}
                            onClick={() => setVerTabla((v) => !v)}
                        >
                            {verTabla
                                ? "Ocultar tabla de datos"
                                : "Ver tabla de datos"}
                        </Button>
                        {verTabla && (
                            <table className="w-full text-sm">
                                <caption className="sr-only">{title}</caption>
                                <thead>
                                    <tr className="text-left text-muted-foreground">
                                        <th scope="col">Periodo</th>
                                        <th scope="col" className="text-right">
                                            {unit}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.map((d) => (
                                        <tr key={d.label}>
                                            <th
                                                scope="row"
                                                className="text-left font-normal"
                                            >
                                                {d.label}
                                            </th>
                                            <td className="text-right">
                                                {format(d.value)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}

type Registro = {
    id: string;
    periodo: string;
    tasaOcupacion: number;
    ingresos: number;
    totalHuespedes: number;
    createdAt: string;
};

export function EstadisticasView() {
    const {
        useEstadisticas,
        useHistoricas,
        useGenerarEstadisticas,
        useEliminarHistorico,
    } = useReportes();
    const [periodo, setPeriodo] = useState(mesActual());
    const [aEliminar, setAEliminar] = useState<string | null>(null);
    const valido = periodoSchema.safeParse(periodo).success;
    const stats = useEstadisticas(valido ? periodo : mesActual());
    const historicas = useHistoricas();
    const generar = useGenerarEstadisticas();
    const eliminar = useEliminarHistorico();
    const e = valido ? stats.data?.response : undefined;

    const columns: Column<Registro>[] = [
        { key: "periodo", header: "Periodo", cell: (r) => r.periodo },
        {
            key: "ocupacion",
            header: "Ocupación",
            cell: (r) => `${r.tasaOcupacion.toFixed(1)} %`,
        },
        {
            key: "ingresos",
            header: "Ingresos",
            className: "text-right",
            cell: (r) => formatMoney(r.ingresos),
        },
        {
            key: "huespedes",
            header: "Huéspedes",
            className: "text-right",
            cell: (r) => r.totalHuespedes,
        },
        {
            key: "acciones",
            header: "Acciones",
            className: "text-right",
            cell: (r) => (
                <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Eliminar registros del periodo ${r.periodo}`}
                    onClick={() => setAEliminar(r.periodo)}
                >
                    Eliminar
                </Button>
            ),
        },
    ];

    return (
        <div>
            <PageHeader
                title="Estadísticas"
                description="Indicadores operativos mensuales y su comparación con el periodo anterior."
                actions={
                    <Button
                        disabled={!valido || generar.isPending}
                        onClick={() =>
                            generar.mutate(
                                { periodo },
                                {
                                    onSuccess: () =>
                                        toast.success(
                                            "Estadísticas generadas correctamente.",
                                        ),
                                },
                            )
                        }
                    >
                        {generar.isPending
                            ? "Generando…"
                            : "Generar y registrar"}
                    </Button>
                }
            />

            <div className="mb-6 max-w-xs space-y-1.5">
                <Label htmlFor="periodo">Periodo (AAAA-MM)</Label>
                <Input
                    id="periodo"
                    type="month"
                    value={periodo}
                    onChange={(ev) => setPeriodo(ev.target.value)}
                    aria-invalid={!valido}
                />
                {!valido && (
                    <p role="alert" className="text-destructive text-sm">
                        Seleccione un periodo válido para generar las
                        estadísticas.
                    </p>
                )}
            </div>

            {e?.sinDatos && (
                <p
                    role="status"
                    className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900 text-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
                >
                    No hay datos para el periodo seleccionado.
                </p>
            )}

            <section
                aria-label="Indicadores del periodo"
                className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <Kpi
                    title="Ocupación"
                    value={e ? `${e.actual.ocupacion.toFixed(1)} %` : undefined}
                    variacion={e?.variacion.ocupacion}
                />
                <Kpi
                    title="Ingresos"
                    value={e ? formatMoney(e.actual.ingresos) : undefined}
                    variacion={e?.variacion.ingresos}
                />
                <Kpi
                    title="Huéspedes"
                    value={e?.actual.huespedes.toString()}
                    variacion={e?.variacion.huespedes}
                />
                <Kpi
                    title="Noches ocupadas"
                    value={e?.actual.nochesOcupadas.toString()}
                />
            </section>

            {e && !e.sinDatos && (
                <section
                    aria-label="Gráficos"
                    className="mb-8 grid gap-4 lg:grid-cols-2"
                >
                    <BarChart
                        title="Ocupación por semana"
                        unit="Ocupación"
                        format={(n) => `${n.toFixed(0)} %`}
                        data={e.ocupacionSemanal.map((s) => ({
                            label: s.semana,
                            value: s.ocupacion,
                        }))}
                    />
                    <BarChart
                        title="Ingresos por mes"
                        unit="Ingresos"
                        format={(n) => formatMoney(n)}
                        data={e.ingresosMensuales.map((s) => ({
                            label: s.mes,
                            value: s.ingresos,
                        }))}
                    />
                </section>
            )}

            <section aria-labelledby="historicos">
                <h2 id="historicos" className="mb-3 font-semibold text-lg">
                    Registros históricos
                </h2>
                <DataGrid
                    columns={columns}
                    rows={historicas.data?.response}
                    loading={historicas.isLoading}
                    empty="Aún no hay registros históricos."
                />
            </section>

            <ConfirmDialog
                open={aEliminar !== null}
                onOpenChange={(o) => !o && setAEliminar(null)}
                title="Eliminar registros históricos"
                description="¿Está seguro de que desea eliminar permanentemente los registros históricos para el período seleccionado?"
                confirmLabel="Eliminar"
                destructive
                pending={eliminar.isPending}
                onConfirm={() => {
                    if (!aEliminar) return;
                    eliminar.mutate(aEliminar, {
                        onSuccess: () =>
                            toast.success(
                                "Registros históricos eliminados correctamente.",
                            ),
                        onSettled: () => setAEliminar(null),
                    });
                }}
            />
        </div>
    );
}
