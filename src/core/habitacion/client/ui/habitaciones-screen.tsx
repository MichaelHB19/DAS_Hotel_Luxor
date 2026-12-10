"use client";

import { Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";
import { useHabitaciones } from "@/core/habitacion/client/hooks";
import {
    ESTADOS_HABITACION,
    TIPOS_HABITACION,
} from "@/core/habitacion/domain/schemas";
import type { Habitacion } from "@/core/habitacion/domain/types";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { AppSelect } from "@/frontend/components/app/native-select";
import { PageHeader } from "@/frontend/components/app/page-header";
import { humanize, StatusBadge } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import { Card, CardContent } from "@/frontend/components/ui/card";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { formatMoney } from "@/frontend/lib/format";
import { HabitacionFormDialog } from "./habitacion-form-dialog";

type Accion =
    | { tipo: "form"; habitacion: Habitacion | null }
    | { tipo: "eliminar"; habitacion: Habitacion }
    | { tipo: "mantenimiento"; habitacion: Habitacion };

export function HabitacionesScreen() {
    const [q, setQ] = useState("");
    const [estado, setEstado] = useState("");
    const [tipo, setTipo] = useState("");
    const [accion, setAccion] = useState<Accion | null>(null);
    const deferredQ = useDeferredValue(q.trim());

    const { useList, useCambiarEstado, useDelete } = useHabitaciones();
    const list = useList({
        q: deferredQ,
        estado: (estado || undefined) as Habitacion["estado"] | undefined,
        tipo: (tipo || undefined) as Habitacion["tipo"] | undefined,
    });
    const cambiarEstado = useCambiarEstado();
    const eliminar = useDelete();

    const data = list.data?.response;
    const panel = data?.panel;
    const items = useMemo(
        () =>
            [...(data?.items ?? [])].sort((a, b) =>
                a.numero.localeCompare(b.numero, "es", { numeric: true }),
            ),
        [data?.items],
    );

    const close = () => setAccion(null);

    const alternar = (h: Habitacion) => {
        const destino =
            h.estado === "MANTENIMIENTO" ? "DISPONIBLE" : "MANTENIMIENTO";
        cambiarEstado.mutate(
            { id: h.id, estado: destino },
            {
                onSuccess: () => {
                    toast.success(
                        `Habitación ${h.numero} ahora está en ${humanize(destino)}.`,
                    );
                    close();
                },
            },
        );
    };

    const columns: Column<Habitacion>[] = [
        {
            key: "numero",
            header: "N°",
            cell: (h) => <span className="font-medium">{h.numero}</span>,
        },
        { key: "tipo", header: "Tipo", cell: (h) => humanize(h.tipo) },
        {
            key: "capacidad",
            header: "Capacidad",
            cell: (h) => h.capacidadMaxima,
            className: "text-right",
        },
        {
            key: "tarifa",
            header: "Tarifa (S/)",
            cell: (h) => formatMoney(h.tarifaBase),
            className: "text-right",
        },
        { key: "piso", header: "Piso", cell: (h) => h.piso },
        {
            key: "estado",
            header: "Estado",
            cell: (h) => <StatusBadge value={h.estado} />,
        },
        {
            key: "obs",
            header: "Observaciones",
            cell: (h) => (
                <span className="text-muted-foreground">
                    {h.observaciones ?? "—"}
                </span>
            ),
            className: "max-w-56 truncate",
        },
        {
            key: "acciones",
            header: "Acciones",
            className: "text-right",
            cell: (h) => {
                const alternable =
                    h.estado === "DISPONIBLE" || h.estado === "MANTENIMIENTO";
                return (
                    <div className="flex justify-end gap-1">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Editar habitación ${h.numero}`}
                            title="Editar"
                            onClick={() =>
                                setAccion({ tipo: "form", habitacion: h })
                            }
                        >
                            <Pencil />
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={!alternable || cambiarEstado.isPending}
                            title={
                                alternable
                                    ? undefined
                                    : "El estado no puede cambiarse manualmente"
                            }
                            aria-label={
                                h.estado === "MANTENIMIENTO"
                                    ? `Marcar habitación ${h.numero} como disponible`
                                    : `Pasar habitación ${h.numero} a mantenimiento`
                            }
                            onClick={() =>
                                h.estado === "MANTENIMIENTO"
                                    ? alternar(h)
                                    : setAccion({
                                          tipo: "mantenimiento",
                                          habitacion: h,
                                      })
                            }
                        >
                            <Wrench />
                            {h.estado === "MANTENIMIENTO"
                                ? "Disponible"
                                : "Mantenimiento"}
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            aria-label={`Eliminar habitación ${h.numero}`}
                            title="Eliminar"
                            onClick={() =>
                                setAccion({ tipo: "eliminar", habitacion: h })
                            }
                        >
                            <Trash2 />
                        </Button>
                    </div>
                );
            },
        },
    ];

    const tarjetas = [
        {
            label: "Disponibles",
            value: panel?.disponibles,
            tone: "text-emerald-700",
        },
        {
            label: "Reservadas",
            value: panel?.reservadas,
            tone: "text-blue-700",
        },
        {
            label: "Ocupadas",
            value: panel?.ocupadas,
            tone: "text-rose-700",
        },
        {
            label: "Mantenimiento",
            value: panel?.mantenimiento,
            tone: "text-orange-700",
        },
    ];

    return (
        <div>
            <PageHeader
                title="Habitaciones"
                description="Disponibilidad en tiempo real y gestión de habitaciones."
                actions={
                    <Button
                        onClick={() =>
                            setAccion({ tipo: "form", habitacion: null })
                        }
                    >
                        <Plus /> Nueva habitación
                    </Button>
                }
            />

            <section
                aria-label="Panel de disponibilidad"
                className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"
            >
                {tarjetas.map((t) => (
                    <Card key={t.label} className="py-4">
                        <CardContent className="px-4">
                            <div className="text-muted-foreground text-sm">
                                {t.label}
                            </div>
                            <div className={`font-semibold text-3xl ${t.tone}`}>
                                {t.value ?? "–"}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </section>

            <div className="mb-4 flex flex-wrap items-end gap-3">
                <div className="grid min-w-60 flex-1 gap-1.5">
                    <Label htmlFor="hab-buscar">Buscar</Label>
                    <Input
                        id="hab-buscar"
                        type="search"
                        placeholder="Buscar por número o tipo..."
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                </div>
                <div className="w-44">
                    <AppSelect
                        id="hab-f-estado"
                        label="Estado"
                        value={estado}
                        onValueChange={setEstado}
                        emptyLabel="Todos"
                        options={ESTADOS_HABITACION.map((x) => ({
                            value: x,
                            label: humanize(x),
                        }))}
                    />
                </div>
                <div className="w-44">
                    <AppSelect
                        id="hab-f-tipo"
                        label="Tipo"
                        value={tipo}
                        onValueChange={setTipo}
                        emptyLabel="Todos"
                        options={TIPOS_HABITACION.map((x) => ({
                            value: x,
                            label: humanize(x),
                        }))}
                    />
                </div>
            </div>

            <DataGrid
                columns={columns}
                rows={list.data ? items : undefined}
                loading={list.isLoading}
                empty="No se encontraron habitaciones con los filtros indicados."
            />

            {accion?.tipo === "form" && (
                <HabitacionFormDialog
                    key={accion.habitacion?.id ?? "nueva"}
                    habitacion={accion.habitacion}
                    onOpenChange={(o) => !o && close()}
                />
            )}
            {accion?.tipo === "mantenimiento" && (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => !o && close()}
                    title="Pasar a Mantenimiento"
                    description={`La habitación ${accion.habitacion.numero} pasará a estado Mantenimiento y no estará disponible.`}
                    confirmLabel="Pasar a Mantenimiento"
                    pending={cambiarEstado.isPending}
                    onConfirm={() => alternar(accion.habitacion)}
                />
            )}
            {accion?.tipo === "eliminar" && (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => !o && close()}
                    title="Eliminar habitación"
                    description={`¿Eliminar la habitación ${accion.habitacion.numero}? Esta acción es irreversible.`}
                    confirmLabel="Eliminar"
                    destructive
                    pending={eliminar.isPending}
                    onConfirm={() =>
                        eliminar.mutate(accion.habitacion.id, {
                            onSuccess: () => {
                                toast.success(
                                    "Operación completada correctamente.",
                                );
                                close();
                            },
                            onError: close,
                        })
                    }
                />
            )}
        </div>
    );
}
