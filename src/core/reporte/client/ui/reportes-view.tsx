"use client";

import { useState } from "react";
import { toast } from "sonner";
import { todayISO } from "@/core/common/pagination";
import { useReportes } from "@/core/reporte/client/hooks";
import {
    type ReporteFiltros,
    reporteFiltrosSchema,
} from "@/core/reporte/client/validation";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { NativeSelect } from "@/frontend/components/app/native-select";
import { PageHeader } from "@/frontend/components/app/page-header";
import { StatusBadge } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/frontend/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/frontend/components/ui/field";
import { Input } from "@/frontend/components/ui/input";
import { useAppForm } from "@/frontend/hooks/use-tanstack-form";
import { formatMoney, formatShortDate } from "@/frontend/lib/format";

const toQuery = (f: ReporteFiltros) => ({
    desde: f.desde,
    hasta: f.hasta,
    estadoCuenta: f.estadoCuenta,
    ...(f.modalidad ? { modalidad: f.modalidad } : {}),
});
type Query = ReturnType<typeof toQuery>;

type Fila = {
    id: string;
    huesped: string;
    habitacion: string;
    fechaIngreso: string;
    importeTotal: number;
    pagadoEnRango: number;
    saldoPendiente: number;
    estadoCuenta: string;
};

const columns: Column<Fila>[] = [
    {
        key: "reserva",
        header: "Reserva",
        cell: (r) => (
            <span className="font-mono text-xs">{r.id.slice(0, 8)}</span>
        ),
    },
    { key: "huesped", header: "Huésped", cell: (r) => r.huesped },
    { key: "habitacion", header: "Habitación", cell: (r) => r.habitacion },
    {
        key: "ingreso",
        header: "Ingreso",
        cell: (r) => formatShortDate(r.fechaIngreso),
    },
    {
        key: "importe",
        header: "Importe",
        className: "text-right",
        cell: (r) => formatMoney(r.importeTotal),
    },
    {
        key: "pagado",
        header: "Pagado en rango",
        className: "text-right",
        cell: (r) => formatMoney(r.pagadoEnRango),
    },
    {
        key: "saldo",
        header: "Saldo",
        className: "text-right",
        cell: (r) => formatMoney(r.saldoPendiente),
    },
    {
        key: "estado",
        header: "Estado",
        cell: (r) => <StatusBadge value={r.estadoCuenta} />,
    },
];

const MODALIDAD_LABEL: Record<string, string> = {
    EFECTIVO: "Efectivo",
    TRANSFERENCIA: "Transferencia",
};

export function ReportesView() {
    const { useFinanciero, useEliminarReporte } = useReportes();
    const [query, setQuery] = useState<Query | null>(null);
    const [confirmar, setConfirmar] = useState(false);
    const [exportando, setExportando] = useState(false);
    const reporte = useFinanciero(query);
    const eliminar = useEliminarReporte();
    const data = reporte.data?.response;

    const hoy = todayISO();
    const form = useAppForm({
        defaultValues: {
            desde: `${hoy.slice(0, 8)}01`,
            hasta: hoy,
            estadoCuenta: "TODOS",
            modalidad: "",
        } as ReporteFiltros,
        validators: { onChange: reporteFiltrosSchema },
        onSubmit: ({ value }) => setQuery(toQuery(value)),
    });

    const exportar = async () => {
        if (!query) return;
        setExportando(true);
        try {
            const res = await fetch(
                `/api/v1/reportes/financiero/exportar?${new URLSearchParams(query)}`,
                { credentials: "include" },
            );
            if (!res.ok) {
                const body = await res.json().catch(() => null);
                toast.error(
                    body?.error?.message ??
                        body?.message ??
                        "No se pudo exportar el reporte.",
                );
                return;
            }
            const url = URL.createObjectURL(await res.blob());
            const a = document.createElement("a");
            a.href = url;
            a.download = `reporte-financiero-${query.desde}_${query.hasta}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            toast.error("No se pudo exportar el reporte.");
        } finally {
            setExportando(false);
        }
    };

    const filas: Fila[] | undefined = data?.filas.map((f) => ({
        ...f,
        id: f.reservaId,
    }));
    const hayDatos = !!data && !data.sinResultados;

    return (
        <div>
            <PageHeader
                title="Reportes financieros"
                description="Ingresos y cuentas pendientes por rango de fechas."
                actions={
                    <>
                        <Button
                            variant="outline"
                            onClick={exportar}
                            disabled={!hayDatos || exportando}
                        >
                            {exportando ? "Exportando…" : "Exportar CSV"}
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => setConfirmar(true)}
                            disabled={!query}
                        >
                            Eliminar reporte
                        </Button>
                    </>
                }
            />

            <form
                className="mb-6 grid items-start gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.handleSubmit();
                }}
            >
                <form.Field name="desde">
                    {(field) => {
                        const invalid = !field.state.meta.isValid;
                        return (
                            <Field data-invalid={invalid}>
                                <FieldLabel htmlFor="desde">Desde</FieldLabel>
                                <Input
                                    id="desde"
                                    type="date"
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(e) =>
                                        field.handleChange(e.target.value)
                                    }
                                    aria-invalid={invalid}
                                />
                                {invalid && (
                                    <FieldError
                                        errors={field.state.meta.errors}
                                    />
                                )}
                            </Field>
                        );
                    }}
                </form.Field>
                <form.Field name="hasta">
                    {(field) => {
                        const invalid = !field.state.meta.isValid;
                        return (
                            <Field data-invalid={invalid}>
                                <FieldLabel htmlFor="hasta">Hasta</FieldLabel>
                                <Input
                                    id="hasta"
                                    type="date"
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(e) =>
                                        field.handleChange(e.target.value)
                                    }
                                    aria-invalid={invalid}
                                />
                                {invalid && (
                                    <FieldError
                                        errors={field.state.meta.errors}
                                    />
                                )}
                            </Field>
                        );
                    }}
                </form.Field>
                <form.Field name="estadoCuenta">
                    {(field) => (
                        <Field>
                            <FieldLabel htmlFor="estadoCuenta">
                                Estado de cuenta
                            </FieldLabel>
                            <NativeSelect
                                id="estadoCuenta"
                                value={field.state.value}
                                onChange={(e) =>
                                    field.handleChange(
                                        e.target
                                            .value as ReporteFiltros["estadoCuenta"],
                                    )
                                }
                            >
                                <option value="TODOS">Todos</option>
                                <option value="PAGADO">Pagado</option>
                                <option value="PENDIENTE">Pendiente</option>
                            </NativeSelect>
                        </Field>
                    )}
                </form.Field>
                <form.Field name="modalidad">
                    {(field) => (
                        <Field>
                            <FieldLabel htmlFor="modalidad">
                                Modalidad de pago
                            </FieldLabel>
                            <NativeSelect
                                id="modalidad"
                                value={field.state.value}
                                onChange={(e) =>
                                    field.handleChange(
                                        e.target
                                            .value as ReporteFiltros["modalidad"],
                                    )
                                }
                            >
                                <option value="">Todas</option>
                                <option value="EFECTIVO">Efectivo</option>
                                <option value="TRANSFERENCIA">
                                    Transferencia
                                </option>
                            </NativeSelect>
                        </Field>
                    )}
                </form.Field>
                <form.Subscribe selector={(s) => s.canSubmit}>
                    {(canSubmit) => (
                        <Button
                            type="submit"
                            className="self-end"
                            disabled={!canSubmit || reporte.isFetching}
                        >
                            {reporte.isFetching ? "Generando…" : "Generar"}
                        </Button>
                    )}
                </form.Subscribe>
            </form>

            {!query && (
                <p className="text-muted-foreground text-sm">
                    Elija los filtros y pulse Generar para ver el reporte.
                </p>
            )}

            {data?.sinResultados && (
                <p
                    role="status"
                    className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900 text-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
                >
                    No hay movimientos para los filtros seleccionados.
                </p>
            )}

            {hayDatos && data && (
                <>
                    <section
                        aria-label="Totales"
                        className="mb-4 grid gap-4 sm:grid-cols-3"
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-medium text-muted-foreground text-sm">
                                    Total de ingresos
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="font-semibold text-2xl">
                                {formatMoney(data.totalIngresos)}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-medium text-muted-foreground text-sm">
                                    Total de pendientes
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="font-semibold text-2xl">
                                {formatMoney(data.totalPendientes)}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-medium text-muted-foreground text-sm">
                                    Total de transacciones
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="font-semibold text-2xl">
                                {data.totalTransacciones}
                            </CardContent>
                        </Card>
                    </section>
                    {data.porModalidad.length > 0 && (
                        <ul
                            className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm"
                            aria-label="Desglose por modalidad"
                        >
                            {data.porModalidad.map((m) => (
                                <li key={m.modalidad}>
                                    <span className="text-muted-foreground">
                                        {MODALIDAD_LABEL[m.modalidad] ??
                                            m.modalidad}
                                        :
                                    </span>{" "}
                                    <strong>{formatMoney(m.total)}</strong> (
                                    {m.n} pago{m.n === 1 ? "" : "s"})
                                </li>
                            ))}
                        </ul>
                    )}
                    <DataGrid
                        columns={columns}
                        rows={filas}
                        loading={reporte.isLoading}
                    />
                </>
            )}

            <ConfirmDialog
                open={confirmar}
                onOpenChange={setConfirmar}
                title="Eliminar reporte"
                description="¿Está seguro de que desea eliminar este reporte financiero? Esta acción no se puede deshacer."
                confirmLabel="Eliminar"
                destructive
                pending={eliminar.isPending}
                onConfirm={() => {
                    if (!query) return;
                    eliminar.mutate(
                        { query },
                        {
                            onSuccess: () => {
                                toast.success(
                                    "Reporte eliminado correctamente.",
                                );
                                setConfirmar(false);
                                setQuery(null);
                            },
                            onError: () => setConfirmar(false),
                        },
                    );
                }}
            />
        </div>
    );
}
