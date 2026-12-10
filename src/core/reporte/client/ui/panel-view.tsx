"use client";

import Link from "next/link";
import { useReportes } from "@/core/reporte/client/hooks";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { PageHeader } from "@/frontend/components/app/page-header";
import { StatusBadge } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/frontend/components/ui/card";
import { Skeleton } from "@/frontend/components/ui/skeleton";
import { formatMoney, formatShortDate } from "@/frontend/lib/format";

function Stat({
    title,
    value,
    hint,
}: {
    title: string;
    value?: string;
    hint?: string;
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="font-medium text-muted-foreground text-sm">
                    {title}
                </CardTitle>
            </CardHeader>
            <CardContent>
                {value === undefined ? (
                    <Skeleton className="h-8 w-28" />
                ) : (
                    <p className="font-semibold text-2xl">{value}</p>
                )}
                {hint && (
                    <p className="mt-1 text-muted-foreground text-xs">{hint}</p>
                )}
            </CardContent>
        </Card>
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
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <Stat
                    title="Ocupación"
                    value={p ? `${p.ocupacion.toFixed(1)} %` : undefined}
                />
                <Stat
                    title="Entradas de hoy"
                    value={p?.entradasHoy.toString()}
                />
                <Stat title="Salidas de hoy" value={p?.salidasHoy.toString()} />
                <Stat
                    title="Ingresos de hoy"
                    value={p ? formatMoney(p.ingresosHoy) : undefined}
                />
                <Stat
                    title="Ingresos del mes"
                    value={p ? formatMoney(p.ingresosMes) : undefined}
                />
                <Stat
                    title="Dinero acumulado"
                    value={p ? formatMoney(p.dineroAcumulado) : undefined}
                />
                <Stat
                    title="Cuentas pendientes"
                    value={p ? formatMoney(p.cuentasPendientes) : undefined}
                />
                <Card>
                    <CardHeader>
                        <CardTitle className="font-medium text-muted-foreground text-sm">
                            Habitaciones por estado
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {h ? (
                            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                                <dt>Disponibles</dt>
                                <dd className="text-right font-medium">
                                    {h.disponibles}
                                </dd>
                                <dt>Reservadas</dt>
                                <dd className="text-right font-medium">
                                    {h.reservadas}
                                </dd>
                                <dt>Ocupadas</dt>
                                <dd className="text-right font-medium">
                                    {h.ocupadas}
                                </dd>
                                <dt>Mantenimiento</dt>
                                <dd className="text-right font-medium">
                                    {h.mantenimiento}
                                </dd>
                                <dt className="text-muted-foreground">Total</dt>
                                <dd className="text-right text-muted-foreground">
                                    {h.total}
                                </dd>
                            </dl>
                        ) : (
                            <Skeleton className="h-20 w-full" />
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
                <DataGrid
                    columns={columns}
                    rows={entradas}
                    loading={query.isLoading}
                    empty="No hay entradas próximas."
                />
            </section>
        </div>
    );
}
