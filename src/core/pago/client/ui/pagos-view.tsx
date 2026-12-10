"use client";

import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { usePagos } from "@/core/pago/client/hooks";
import { PagoForm } from "@/core/pago/client/ui/pago-form";
import { MODALIDADES } from "@/core/pago/domain/schemas";
import type { Pago } from "@/core/pago/domain/types";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { DataGrid } from "@/frontend/components/app/data-grid";
import { NativeSelect } from "@/frontend/components/app/native-select";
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
import { formatMoney, formatShortDate } from "@/frontend/lib/format";

type Accion =
    | { tipo: "crear" }
    | { tipo: "editar"; pago: Pago }
    | { tipo: "eliminar"; pago: Pago };

function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

function PagoDialog({ pago, onClose }: { pago?: Pago; onClose: () => void }) {
    const { useCreate, useUpdate } = usePagos();
    const create = useCreate();
    const update = useUpdate(pago?.id ?? "");
    const pending = create.isPending || update.isPending;

    return (
        <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {pago ? "Editar pago" : "Registrar pago"}
                    </DialogTitle>
                    <DialogDescription>
                        Solo se admite efectivo o transferencia bancaria.
                    </DialogDescription>
                </DialogHeader>
                <PagoForm
                    pago={pago}
                    pending={pending}
                    onCancel={onClose}
                    onSubmit={async (v) => {
                        const ok = pago
                            ? await update
                                  .mutateAsync({
                                      monto: v.monto,
                                      modalidadPago: v.modalidadPago,
                                      numOperacion: v.numOperacion,
                                      entidadBancaria: v.entidadBancaria,
                                      fechaAcreditacion: v.fechaAcreditacion,
                                  })
                                  .then(() => true)
                                  .catch(() => false)
                            : await create
                                  .mutateAsync(v)
                                  .then(() => true)
                                  .catch(() => false);
                        if (ok) {
                            toast.success(
                                pago
                                    ? "Pago actualizado correctamente."
                                    : "Pago registrado correctamente.",
                            );
                            onClose();
                        }
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}

export function PagosView() {
    const { useList, useDelete } = usePagos();
    const [q, setQ] = useState("");
    const [modalidad, setModalidad] = useState("");
    const [desde, setDesde] = useState("");
    const [hasta, setHasta] = useState("");
    const [page, setPage] = useState(1);
    const [accion, setAccion] = useState<Accion | null>(null);
    const dq = useDebounced(q);

    // biome-ignore lint/correctness/useExhaustiveDependencies: reinicia la página al cambiar filtros
    useEffect(() => setPage(1), [dq, modalidad, desde, hasta]);

    const rangoInvalido = Boolean(desde && hasta && hasta < desde);
    const list = useList({
        q: dq,
        page,
        perPage: 20,
        modalidad:
            modalidad === "EFECTIVO" || modalidad === "TRANSFERENCIA"
                ? modalidad
                : undefined,
        desde: desde && !rangoInvalido ? desde : undefined,
        hasta: hasta && !rangoInvalido ? hasta : undefined,
    });
    const data = list.data?.response;
    const del = useDelete();

    return (
        <>
            <PageHeader
                title="Pagos"
                description="Registro y consulta de pagos de reservas (efectivo y transferencia)."
                actions={
                    <Button onClick={() => setAccion({ tipo: "crear" })}>
                        <PlusIcon aria-hidden /> Registrar pago
                    </Button>
                }
            />
            <div className="mb-4 flex flex-wrap items-end gap-3">
                <div className="flex min-w-60 flex-1 flex-col gap-1.5">
                    <Label htmlFor="pag-q">
                        Buscar por huésped, habitación u operación
                    </Label>
                    <Input
                        id="pag-q"
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                </div>
                <div className="flex w-44 flex-col gap-1.5">
                    <Label htmlFor="pag-mod">Modalidad</Label>
                    <NativeSelect
                        id="pag-mod"
                        value={modalidad}
                        onChange={(e) => setModalidad(e.target.value)}
                    >
                        <option value="">Todas</option>
                        {MODALIDADES.map((m) => (
                            <option key={m} value={m}>
                                {m === "EFECTIVO"
                                    ? "Efectivo"
                                    : "Transferencia"}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="pag-desde">Desde</Label>
                    <Input
                        id="pag-desde"
                        type="date"
                        value={desde}
                        onChange={(e) => setDesde(e.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="pag-hasta">Hasta</Label>
                    <Input
                        id="pag-hasta"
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
                empty="No hay pagos registrados."
                page={data?.page}
                pageCount={data?.pageCount}
                total={data?.total}
                onPageChange={setPage}
                columns={[
                    {
                        key: "fec",
                        header: "Fecha",
                        cell: (p) => formatShortDate(p.fecha),
                    },
                    {
                        key: "hue",
                        header: "Huésped",
                        cell: (p) => (
                            <span className="font-medium">
                                {p.huespedNombre}
                            </span>
                        ),
                    },
                    {
                        key: "hab",
                        header: "Hab.",
                        cell: (p) => p.habitacionNumero,
                    },
                    {
                        key: "mon",
                        header: "Monto",
                        cell: (p) => formatMoney(p.monto),
                        className: "text-right",
                    },
                    {
                        key: "mod",
                        header: "Modalidad",
                        cell: (p) => <StatusBadge value={p.modalidadPago} />,
                    },
                    {
                        key: "op",
                        header: "N° operación",
                        cell: (p) =>
                            p.numOperacion
                                ? `${p.numOperacion}${p.entidadBancaria ? ` (${p.entidadBancaria})` : ""}`
                                : "—",
                    },
                    {
                        key: "res",
                        header: "Responsable",
                        cell: (p) => p.responsable,
                    },
                    {
                        key: "acc",
                        header: "Acciones",
                        className: "text-right",
                        cell: (p) => (
                            <div className="flex justify-end gap-1">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Editar pago de ${p.huespedNombre}`}
                                    onClick={() =>
                                        setAccion({ tipo: "editar", pago: p })
                                    }
                                >
                                    <PencilIcon aria-hidden />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Eliminar pago de ${p.huespedNombre}`}
                                    onClick={() =>
                                        setAccion({ tipo: "eliminar", pago: p })
                                    }
                                >
                                    <Trash2Icon aria-hidden />
                                </Button>
                            </div>
                        ),
                    },
                ]}
            />
            {accion?.tipo === "crear" && (
                <PagoDialog onClose={() => setAccion(null)} />
            )}
            {accion?.tipo === "editar" && (
                <PagoDialog
                    pago={accion.pago}
                    onClose={() => setAccion(null)}
                />
            )}
            {accion?.tipo === "eliminar" && (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => !o && setAccion(null)}
                    title="Eliminar pago"
                    description={`¿Eliminar el pago de ${formatMoney(accion.pago.monto)} de ${accion.pago.huespedNombre}? Solo se permite si la reserva está Pendiente o Cancelada.`}
                    confirmLabel="Eliminar"
                    destructive
                    pending={del.isPending}
                    onConfirm={() =>
                        del.mutate(accion.pago.id, {
                            onSuccess: (res) => {
                                const saldo = res.response?.saldoPendiente;
                                toast.success(
                                    saldo === undefined
                                        ? "Pago eliminado."
                                        : `Pago eliminado. Saldo pendiente de la reserva: ${formatMoney(saldo)}.`,
                                );
                                setAccion(null);
                            },
                            onError: () => setAccion(null),
                        })
                    }
                />
            )}
        </>
    );
}
