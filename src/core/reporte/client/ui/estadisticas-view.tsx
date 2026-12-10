"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useReportes } from "@/core/reporte/client/hooks";
import { periodoSchema } from "@/core/reporte/domain/schemas";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { PageHeader } from "@/frontend/components/app/page-header";
import { BarChart } from "@/frontend/components/arc/bar-chart/bar-chart";
import { LineChart } from "@/frontend/components/arc/line-chart/line-chart";
import { MetricCard } from "@/frontend/components/arc/metric-card/metric-card";
import { PeriodoField } from "@/frontend/components/arc-fields";
import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertIcon,
} from "@/frontend/components/motion/alert";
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

const mesActual = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

function Kpi({
    label,
    value,
    variacion,
    suffix,
    money = false,
    contexto,
}: {
    label: string;
    value?: number;
    variacion?: number | null;
    suffix?: string;
    money?: boolean;
    contexto?: string;
}) {
    if (value === undefined) {
        return <Skeleton className="h-36 w-full rounded-2xl" />;
    }
    const tieneVariacion = variacion !== null && variacion !== undefined;
    return (
        <MetricCard
            label={label}
            value={value}
            locale="es-PE"
            prefix={money ? "S/ " : undefined}
            suffix={suffix}
            decimals={money ? 2 : suffix ? 1 : 0}
            change={
                tieneVariacion
                    ? `${variacion >= 0 ? "+" : "−"}${Math.abs(variacion).toFixed(1)} %`
                    : undefined
            }
            context={
                contexto ??
                (tieneVariacion
                    ? "Variación respecto al periodo anterior"
                    : "Sin periodo anterior")
            }
        />
    );
}

type Punto = { label: string; value: number };

/** Tabla alternativa accesible con los mismos datos del gráfico. */
function TablaDatos({
    title,
    unit,
    data,
    format,
}: {
    title: string;
    unit: string;
    data: Punto[];
    format: (n: number) => string;
}) {
    const [verTabla, setVerTabla] = useState(false);
    return (
        <>
            <Button
                variant="link"
                size="sm"
                className="px-0"
                aria-expanded={verTabla}
                onClick={() => setVerTabla((v) => !v)}
            >
                {verTabla ? "Ocultar tabla de datos" : "Ver tabla de datos"}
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
    );
}

function OcupacionSemanal({
    periodo,
    data,
}: {
    periodo: string;
    data: Punto[];
}) {
    const format = (n: number) => `${n.toFixed(0)} %`;
    const title = "Ocupación por semana";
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
                        <BarChart
                            label="Ocupación"
                            period={periodo}
                            averageLabel="Promedio semanal"
                            valueLabel="Ocupación"
                            categoryLabel="Semana"
                            formatValue={format}
                            data={data.map((d, i) => ({
                                key: `${i}-${d.label}`,
                                label: d.label,
                                axisLabel: d.label,
                                value: d.value,
                            }))}
                        />
                        <TablaDatos
                            title={title}
                            unit="Ocupación"
                            data={data}
                            format={format}
                        />
                    </>
                )}
            </CardContent>
        </Card>
    );
}

function IngresosMensuales({ data }: { data: Punto[] }) {
    const title = "Ingresos por mes";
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
                        <LineChart
                            label="Ingresos por mes"
                            categoryLabel="Mes"
                            emptyLabel="Sin datos."
                            legend={false}
                            series={[
                                {
                                    key: "ingresos",
                                    label: "Ingresos",
                                    area: true,
                                },
                            ]}
                            formatValue={(n) => formatMoney(n)}
                            data={data.map((d, i) => ({
                                key: `${i}-${d.label}`,
                                label: d.label,
                                axisLabel: d.label,
                                values: { ingresos: d.value },
                            }))}
                        />
                        <TablaDatos
                            title={title}
                            unit="Ingresos"
                            data={data}
                            format={formatMoney}
                        />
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
                <Label>Periodo</Label>
                <PeriodoField value={periodo} onValueChange={setPeriodo} />
                {!valido && (
                    <p role="alert" className="text-destructive text-sm">
                        Seleccione un periodo válido para generar las
                        estadísticas.
                    </p>
                )}
            </div>

            {e?.sinDatos && (
                <Alert variant="warning" className="mb-4">
                    <AlertIcon />
                    <AlertContent>
                        <AlertDescription>
                            No hay datos para el periodo seleccionado.
                        </AlertDescription>
                    </AlertContent>
                </Alert>
            )}

            <section
                aria-label="Indicadores del periodo"
                className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <Kpi
                    label="Ocupación"
                    value={e?.actual.ocupacion}
                    suffix=" %"
                    variacion={e?.variacion.ocupacion}
                />
                <Kpi
                    label="Ingresos"
                    value={e?.actual.ingresos}
                    money
                    variacion={e?.variacion.ingresos}
                />
                <Kpi
                    label="Huéspedes"
                    value={e?.actual.huespedes}
                    variacion={e?.variacion.huespedes}
                />
                <Kpi
                    label="Noches ocupadas"
                    value={e?.actual.nochesOcupadas}
                    contexto="Noches-habitación del periodo"
                />
            </section>

            {e && !e.sinDatos && (
                <section
                    aria-label="Gráficos"
                    className="mb-8 grid gap-4 lg:grid-cols-2"
                >
                    <OcupacionSemanal
                        periodo={periodo}
                        data={e.ocupacionSemanal.map((s) => ({
                            label: s.semana,
                            value: s.ocupacion,
                        }))}
                    />
                    <IngresosMensuales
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
