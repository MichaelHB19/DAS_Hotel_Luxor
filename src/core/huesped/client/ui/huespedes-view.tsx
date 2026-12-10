"use client";

import { HistoryIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useHuespedes } from "@/core/huesped/client/hooks";
import { HistorialHuespedDrawer } from "@/core/huesped/client/ui/historial-huesped-drawer";
import { HuespedForm } from "@/core/huesped/client/ui/huesped-form";
import type { Huesped } from "@/core/huesped/domain/types";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { DataGrid } from "@/frontend/components/app/data-grid";
import { PageHeader } from "@/frontend/components/app/page-header";
import { StatusBadge } from "@/frontend/components/app/status-badge";
import { Avatar } from "@/frontend/components/arc/avatar/avatar";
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

type Accion =
    | { tipo: "crear" }
    | { tipo: "editar"; huesped: Huesped }
    | { tipo: "eliminar"; huesped: Huesped }
    | { tipo: "historial"; huesped: Huesped };

const docLabel = (h: Huesped) =>
    `${h.tipoDocumento === "DNI" ? "DNI" : h.tipoDocumento === "PASAPORTE" ? "Pas." : "CE"} ${h.numDocumento}`;

function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

function CrearEditarDialog({
    huesped,
    onClose,
}: {
    huesped?: Huesped;
    onClose: () => void;
}) {
    const { useCreate, useUpdate } = useHuespedes();
    const create = useCreate();
    const update = useUpdate(huesped?.id ?? "");
    const pending = create.isPending || update.isPending;

    return (
        <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {huesped ? "Editar huésped" : "Registrar huésped"}
                    </DialogTitle>
                    <DialogDescription>
                        {huesped
                            ? "El tipo y número de documento no se pueden modificar."
                            : "Complete los datos. Los campos con * son obligatorios."}
                    </DialogDescription>
                </DialogHeader>
                <HuespedForm
                    huesped={huesped}
                    pending={pending}
                    onCancel={onClose}
                    onSubmit={async (v) => {
                        if (huesped) {
                            const {
                                tipoDocumento: _t,
                                numDocumento: _n,
                                ...cambios
                            } = v;
                            await update
                                .mutateAsync(cambios)
                                .catch(() => null)
                                .then((r) => {
                                    if (r) {
                                        toast.success(
                                            "Huésped actualizado correctamente.",
                                        );
                                        onClose();
                                    }
                                });
                        } else {
                            await create
                                .mutateAsync(v)
                                .catch(() => null)
                                .then((r) => {
                                    if (r) {
                                        toast.success(
                                            "Huésped registrado correctamente.",
                                        );
                                        onClose();
                                    }
                                });
                        }
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}

export function HuespedesView() {
    const { useList, useDelete } = useHuespedes();
    const [q, setQ] = useState("");
    const [nacionalidad, setNacionalidad] = useState("");
    const [page, setPage] = useState(1);
    const [accion, setAccion] = useState<Accion | null>(null);
    const dq = useDebounced(q);
    const dn = useDebounced(nacionalidad);

    // biome-ignore lint/correctness/useExhaustiveDependencies: reinicia la página al cambiar filtros
    useEffect(() => setPage(1), [dq, dn]);

    const list = useList({ q: dq, nacionalidad: dn, page, perPage: 20 });
    const data = list.data?.response;
    const del = useDelete();

    return (
        <>
            <PageHeader
                title="Huéspedes"
                description="Registro y consulta de huéspedes del hotel."
                actions={
                    <Button onClick={() => setAccion({ tipo: "crear" })}>
                        <PlusIcon aria-hidden /> Registrar huésped
                    </Button>
                }
            />
            <div className="mb-4 flex flex-wrap items-end gap-3">
                <div className="flex min-w-60 flex-1 flex-col gap-1.5">
                    <Label htmlFor="hue-q">Buscar por nombre o documento</Label>
                    <Input
                        id="hue-q"
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Ej. Quispe o 12345678"
                    />
                </div>
                <div className="flex w-52 flex-col gap-1.5">
                    <Label htmlFor="hue-nac">Nacionalidad</Label>
                    <Input
                        id="hue-nac"
                        value={nacionalidad}
                        onChange={(e) => setNacionalidad(e.target.value)}
                        placeholder="Ej. Peruana"
                    />
                </div>
            </div>
            <DataGrid
                loading={list.isLoading}
                rows={data?.items}
                empty="No se encontraron huéspedes."
                page={data?.page}
                pageCount={data?.pageCount}
                total={data?.total}
                onPageChange={setPage}
                columns={[
                    {
                        key: "nom",
                        header: "Huésped",
                        cell: (h) => (
                            <span className="flex items-center gap-2 font-medium">
                                <Avatar
                                    name={`${h.nombres} ${h.apellidos}`}
                                    size="sm"
                                />
                                {h.apellidos}, {h.nombres}
                            </span>
                        ),
                    },
                    { key: "doc", header: "Documento", cell: docLabel },
                    {
                        key: "nac",
                        header: "Nacionalidad",
                        cell: (h) => h.nacionalidad,
                    },
                    { key: "tel", header: "Teléfono", cell: (h) => h.telefono },
                    {
                        key: "vis",
                        header: "Visitas",
                        cell: (h) => h.frecuenciaVisitas,
                        className: "text-right",
                    },
                    {
                        key: "cat",
                        header: "Categoría",
                        cell: (h) => <StatusBadge value={h.categoria} />,
                    },
                    {
                        key: "acc",
                        header: "Acciones",
                        className: "text-right",
                        cell: (h) => (
                            <div className="flex justify-end gap-1">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Ver historial de ${h.nombres} ${h.apellidos}`}
                                    onClick={() =>
                                        setAccion({
                                            tipo: "historial",
                                            huesped: h,
                                        })
                                    }
                                >
                                    <HistoryIcon aria-hidden />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Editar a ${h.nombres} ${h.apellidos}`}
                                    onClick={() =>
                                        setAccion({
                                            tipo: "editar",
                                            huesped: h,
                                        })
                                    }
                                >
                                    <PencilIcon aria-hidden />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Eliminar a ${h.nombres} ${h.apellidos}`}
                                    onClick={() =>
                                        setAccion({
                                            tipo: "eliminar",
                                            huesped: h,
                                        })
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
                <CrearEditarDialog onClose={() => setAccion(null)} />
            )}
            {accion?.tipo === "editar" && (
                <CrearEditarDialog
                    huesped={accion.huesped}
                    onClose={() => setAccion(null)}
                />
            )}
            {accion?.tipo === "historial" && (
                <HistorialHuespedDrawer
                    huesped={accion.huesped}
                    onClose={() => setAccion(null)}
                />
            )}
            {accion?.tipo === "eliminar" && (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => !o && setAccion(null)}
                    title="Eliminar huésped"
                    description={`¿Desea eliminar a ${accion.huesped.nombres} ${accion.huesped.apellidos}? Esta acción no se puede deshacer y se bloquea si tiene reservas o historial.`}
                    confirmLabel="Eliminar"
                    destructive
                    pending={del.isPending}
                    onConfirm={() =>
                        del.mutate(accion.huesped.id, {
                            onSuccess: () => {
                                toast.success(
                                    "Huésped eliminado correctamente.",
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
