"use client";

import { CalendarX2 } from "lucide-react";
import Link from "next/link";
import { useReportes } from "@/core/reporte/client/hooks";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { PageHeader } from "@/frontend/components/app/page-header";
import { StatusBadge } from "@/frontend/components/app/status-badge";
import { DonutChart } from "@/frontend/components/arc/donut-chart/donut-chart";
import { EmptyState } from "@/frontend/components/arc/empty-state/empty-state";
import { MetricCard } from "@/frontend/components/arc/metric-card/metric-card";
import { Button } from "@/frontend/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/frontend/components/ui/card";
import { Skeleton } from "@/frontend/components/ui/skeleton";
import { formatShortDate } from "@/frontend/lib/format";

function Stat({
    label,
    value,
    context,
    money = false,
    suffix,
}: {
    label: string;
    value?: number;
    context: string;
    money?: boolean;
    suffix?: string;
}) {
    if (value === undefined) {
        return <Skeleton className="h-36 w-full rounded-2xl" />;
    }
    return (
        <MetricCard
            label={label}
            value={value}
            context={context}
            locale="es-PE"
            prefix={money ? "S/ " : undefined}
            suffix={suffix}
            decimals={money ? 2 : suffix ? 1 : 0}
        />
    );
}

type Entrada = {
    id: string;
    reservaId: string;
    huesped: string;
    habitacion: string;
    fechaIngreso: string;
    estado: string;
};

const columns: Column<Entrada>[] = [
    { key: "huesped", header: "Huésped", cell: (r) => r.huesped },
    { key: "habitacion", header: "Habitación", cell: (r) => r.habitacion },
    {
        key: "ingreso",
        header: "Ingreso",
        cell: (r) => formatShortDate(r.fechaIngreso),
    },
    {
        key: "estado",
        header: "Estado",
        cell: (r) => <StatusBadge value={r.estado} />,
    },
];

export function PanelView() {
    const { usePanel } = useReportes();
    const query = usePanel();
    const p = query.data?.response;
    const h = p?.habitaciones;
    const entradas: Entrada[] | undefined = p?.proximasEntradas.map((e) => ({
        ...e,
        id: e.reservaId,
    }));

    return (
        <div>
            <PageHeader
                title="Panel de control"
                description={
                    p
                        ? `Indicadores al ${formatShortDate(p.fecha)} · se actualiza cada 30 segundos`
                        : "Indicadores en tiempo real"
                }
            />
            <section
                aria-label="Indicadores"
                className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <Stat
                    label="Ocupación"
                    value={p ? Math.round(p.ocupacion * 10) / 10 : undefined}
                    suffix=" %"
                    context="Habitaciones ocupadas sobre el total"
                />
                <Stat
                    label="Entradas de hoy"
                    value={p?.entradasHoy}
                    context="Huéspedes que ingresan hoy"
                />
                <Stat
                    label="Salidas de hoy"
                    value={p?.salidasHoy}
                    context="Huéspedes que se retiran hoy"
                />
                <Stat
                    label="Ingresos de hoy"
                    value={p?.ingresosHoy}
                    money
                    context="Pagos registrados hoy"
                />
                <Stat
                    label="Ingresos del mes"
                    value={p?.ingresosMes}
                    money
                    context="Acumulado del mes en curso"
                />
                <Stat
                    label="Dinero acumulado"
                    value={p?.dineroAcumulado}
                    money
                    context="Total cobrado en caja"
                />
                <Stat
                    label="Cuentas pendientes"
                    value={p?.cuentasPendientes}
                    money
                    context="Saldo por cobrar"
                />
                <Card>
                    <CardHeader>
                        <CardTitle className="font-medium text-muted-foreground text-sm">
                            Habitaciones por estado
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex justify-center">
                        {h ? (
                            <DonutChart
                                label="Habitaciones por estado"
                                unit="hab."
                                totalLabel="Total"
                                size={160}
                                thickness={18}
                                groupBelow={0}
                                data={[
                                    {
                                        key: "disponibles",
                                        label: "Disponibles",
                                        value: h.disponibles,
                                    },
                                    {
                                        key: "reservadas",
                                        label: "Reservadas",
                                        value: h.reservadas,
                                    },
                                    {
                                        key: "ocupadas",
                                        label: "Ocupadas",
                                        value: h.ocupadas,
                                    },
                                    {
                                        key: "mantenimiento",
                                        label: "Mantenimiento",
                                        value: h.mantenimiento,
                                    },
                                ]}
                                emptyLabel="Sin habitaciones registradas."
                            />
                        ) : (
                            <Skeleton className="h-40 w-full" />
                        )}
                    </CardContent>
                </Card>
            </section>

            <section aria-labelledby="proximas" className="mt-8">
                <div className="mb-3 flex items-center justify-between">
                    <h2 id="proximas" className="font-semibold text-lg">
                        Próximas entradas
                    </h2>
                    <Button asChild variant="outline" size="sm">
                        <Link href="/reservas">Ver reservas</Link>
                    </Button>
                </div>
                {!query.isLoading && entradas?.length === 0 ? (
                    <EmptyState
                        title="No hay entradas próximas"
                        description="Cuando existan reservas con ingreso próximo aparecerán aquí."
                        icon={<CalendarX2 size={24} strokeWidth={1.5} />}
                    />
                ) : (
                    <DataGrid
                        columns={columns}
                        rows={entradas}
                        loading={query.isLoading}
                    />
                )}
            </section>
        </div>
    );
}
