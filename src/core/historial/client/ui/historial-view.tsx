"use client";

import { EyeIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { useHistorial } from "@/core/historial/client/hooks";

import type { estadiaSchema } from "@/core/historial/domain/schemas";
import { RETENCION_ANIOS } from "@/core/historial/domain/schemas";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { DataGrid } from "@/frontend/components/app/data-grid";
import { PageHeader } from "@/frontend/components/app/page-header";
import { StatusBadge } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { formatShortDate } from "@/frontend/lib/format";

type Estadia = z.infer<typeof estadiaSchema>;

function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

function Dato({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div>
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="text-sm">{children}</dd>
        </div>
    );
}

export function HistorialView() {
    const { useList, useDelete } = useHistorial();
    const [q, setQ] = useState("");
    const [desde, setDesde] = useState("");
    const [hasta, setHasta] = useState("");
    const [page, setPage] = useState(1);
    const [detalle, setDetalle] = useState<Estadia | null>(null);
    const [eliminar, setEliminar] = useState<Estadia | null>(null);
    const dq = useDebounced(q);

    // biome-ignore lint/correctness/useExhaustiveDependencies: reinicia la página al cambiar filtros
    useEffect(() => setPage(1), [dq, desde, hasta]);

    const rangoInvalido = Boolean(desde && hasta && hasta < desde);
    const list = useList({
        q: dq,
        page,
        perPage: 20,
        desde: desde && !rangoInvalido ? desde : undefined,
        hasta: hasta && !rangoInvalido ? hasta : undefined,
    });
    const data = list.data?.response;
    const del = useDelete();

    return (
        <>
            <PageHeader
                title="Historial de estadías"
                description={`Estadías concluidas, de la más reciente a la más antigua. Son inmutables y se conservan ${RETENCION_ANIOS} años.`}
            />
            <div className="mb-4 flex flex-wrap items-end gap-3">
                <div className="flex min-w-60 flex-1 flex-col gap-1.5">
                    <Label htmlFor="his-q">
                        Buscar por huésped o documento
                    </Label>
                    <Input
                        id="his-q"
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="his-desde">Desde</Label>
                    <Input
                        id="his-desde"
                        type="date"
                        value={desde}
                        onChange={(e) => setDesde(e.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="his-hasta">Hasta</Label>
                    <Input
                        id="his-hasta"
                        type="date"
                        value={hasta}
                        min={desde || undefined}
                        onChange={(e) => setHasta(e.target.value)}
                        aria-invalid={rangoInvalido}
                    />
                </div>
            </div>
            {rangoInvalido && (
                <p role="alert" className="mb-3 text-destructive text-sm">
                    La fecha Hasta debe ser mayor o igual que la fecha Desde.
                </p>
            )}
            <DataGrid
                loading={list.isLoading}
                rows={data?.items}
                empty="No hay estadías en el historial."
                page={data?.page}
                pageCount={data?.pageCount}
                total={data?.total}
                onPageChange={setPage}
                columns={[
                    {
                        key: "hue",
                        header: "Huésped",
                        cell: (e) => (
                            <span className="font-medium">
                                {e.huespedNombre}
                            </span>
                        ),
                    },
                    {
                        key: "doc",
                        header: "Documento",
                        cell: (e) => e.huespedDocumento,
                    },
                    {
                        key: "ing",
                        header: "Ingreso",
                        cell: (e) => formatShortDate(e.fechaIngreso),
                    },
                    {
                        key: "sal",
                        header: "Salida",
                        cell: (e) => formatShortDate(e.fechaSalida),
                    },
                    {
                        key: "tipo",
                        header: "Habitación",
                        cell: (e) => <StatusBadge value={e.tipoHabitacion} />,
                    },
                    {
                        key: "est",
                        header: "Estado",
                        cell: (e) => <StatusBadge value={e.estado} />,
                    },
                    {
                        key: "acc",
                        header: "Acciones",
                        className: "text-right",
                        cell: (e) => (
                            <div className="flex justify-end gap-1">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Ver detalle de la estadía de ${e.huespedNombre}`}
                                    onClick={() => setDetalle(e)}
                                >
                                    <EyeIcon aria-hidden />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Eliminar la estadía de ${e.huespedNombre}`}
                                    onClick={() => setEliminar(e)}
                                >
                                    <Trash2Icon aria-hidden />
                                </Button>
                            </div>
                        ),
                    },
                ]}
            />
            {detalle && (
                <Dialog open onOpenChange={(o) => !o && setDetalle(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Detalle de la estadía</DialogTitle>
                            <DialogDescription>
                                Registro de solo lectura: el historial concluido
                                no puede editarse.
                            </DialogDescription>
                        </DialogHeader>
                        <dl className="grid grid-cols-2 gap-3">
                            <Dato label="Huésped">{detalle.huespedNombre}</Dato>
                            <Dato label="Documento">
                                {detalle.huespedDocumento}
                            </Dato>
                            <Dato label="Ingreso">
                                {formatShortDate(detalle.fechaIngreso)}
                            </Dato>
                            <Dato label="Salida">
                                {formatShortDate(detalle.fechaSalida)}
                            </Dato>
                            <Dato label="Tipo de habitación">
                                <StatusBadge value={detalle.tipoHabitacion} />
                            </Dato>
                            <Dato label="Estado">
                                <StatusBadge value={detalle.estado} />
                            </Dato>
                            <div className="col-span-2">
                                <Dato label="Observaciones">
                                    {detalle.observaciones ?? "—"}
                                </Dato>
                            </div>
                        </dl>
                    </DialogContent>
                </Dialog>
            )}
            {eliminar && (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => !o && setEliminar(null)}
                    title="Eliminar estadía del historial"
                    description={`Solo pueden eliminarse estadías cuya retención de ${RETENCION_ANIOS} años haya vencido. ¿Eliminar la estadía de ${eliminar.huespedNombre}?`}
                    confirmLabel="Eliminar"
                    destructive
                    pending={del.isPending}
                    onConfirm={() =>
                        del.mutate(eliminar.id, {
                            onSuccess: () => {
                                toast.success(
                                    "Estadía eliminada del historial.",
                                );
                                setEliminar(null);
                            },
                            onError: () => setEliminar(null),
                        })
                    }
                />
            )}
        </>
    );
}
