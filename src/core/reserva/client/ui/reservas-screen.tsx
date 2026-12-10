"use client";

import {
    Ban,
    Banknote,
    CircleCheck,
    Eye,
    LogIn,
    LogOut,
    MoreHorizontal,
    Pencil,
    Plus,
} from "lucide-react";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";
import { useReservas } from "@/core/reserva/client/hooks";
import { ESTADOS_RESERVA } from "@/core/reserva/domain/schemas";
import type { Reserva } from "@/core/reserva/domain/types";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { NativeSelect } from "@/frontend/components/app/native-select";
import { PageHeader } from "@/frontend/components/app/page-header";
import { humanize, StatusBadge } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/frontend/components/ui/dropdown-menu";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { formatMoney, formatShortDate } from "@/frontend/lib/format";
import { CheckOutDialog } from "./checkout-dialog";
import { PagoDialog } from "./pago-dialog";
import { ReservaDetalleDialog } from "./reserva-detalle-dialog";
import { ReservaFormDialog } from "./reserva-form-dialog";

type Accion =
    | { tipo: "form"; reserva: Reserva | null }
    | {
          tipo: "detalle" | "pago" | "checkout" | "checkin" | "cancelar";
          reserva: Reserva;
      };

const PER_PAGE = 15;

export function ReservasScreen() {
    const [q, setQ] = useState("");
    const [estado, setEstado] = useState("");
    const [desde, setDesde] = useState("");
    const [hasta, setHasta] = useState("");
    const [page, setPage] = useState(1);
    const [accion, setAccion] = useState<Accion | null>(null);

    const term = useDeferredValue(q.trim());
    const rangoInvalido = Boolean(desde && hasta && hasta < desde);

    const { useList, useConfirmar, useCancelar, useCheckIn } = useReservas();
    const list = useList({
        page,
        perPage: PER_PAGE,
        q: term,
        estado: (estado || undefined) as Reserva["estado"] | undefined,
        desde: desde || undefined,
        hasta: hasta && !rangoInvalido ? hasta : undefined,
    });
    const confirmar = useConfirmar();
    const cancelar = useCancelar();
    const checkIn = useCheckIn();

    const data = list.data?.response;
    const close = () => setAccion(null);
    // Cualquier cambio de filtro vuelve a la página 1.
    const filtro = (set: (v: string) => void) => (v: string) => {
        set(v);
        setPage(1);
    };

    const columns: Column<Reserva>[] = [
        {
            key: "huesped",
            header: "Huésped",
            cell: (r) => (
                <div>
                    <div className="font-medium">{r.huespedNombre}</div>
                    <div className="text-muted-foreground text-xs">
                        {r.huespedDocumento}
                    </div>
                </div>
            ),
        },
        {
            key: "hab",
            header: "Habitación",
            cell: (r) => `${humanize(r.habitacionTipo)} ${r.habitacionNumero}`,
        },
        {
            key: "ingreso",
            header: "Ingreso",
            cell: (r) => formatShortDate(r.fechaIngreso),
        },
        {
            key: "salida",
            header: "Salida",
            cell: (r) => formatShortDate(r.fechaSalida),
        },
        {
            key: "noches",
            header: "Noches",
            cell: (r) => r.numNoches,
            className: "text-right",
        },
        {
            key: "importe",
            header: "Importe",
            cell: (r) => formatMoney(r.importeTotal),
            className: "text-right",
        },
        {
            key: "pagado",
            header: "Pagado",
            cell: (r) => formatMoney(r.pagado),
            className: "text-right",
        },
        {
            key: "saldo",
            header: "Saldo",
            className: "text-right",
            cell: (r) => (
                <span
                    className={
                        r.saldoPendiente > 0 && r.estado !== "CANCELADA"
                            ? "font-semibold text-destructive"
                            : "text-muted-foreground"
                    }
                >
                    {formatMoney(r.saldoPendiente)}
                </span>
            ),
        },
        {
            key: "estado",
            header: "Estado",
            cell: (r) => <StatusBadge value={r.estado} />,
        },
        {
            key: "acciones",
            header: "Acciones",
            className: "text-right",
            cell: (r) => acciones(r),
        },
    ];

    function acciones(r: Reserva) {
        const activa = r.estado === "PENDIENTE" || r.estado === "CONFIRMADA";
        const puedeCheckIn = r.estado === "CONFIRMADA" && !r.checkIn;
        const puedeCheckOut =
            r.estado === "CONFIRMADA" && Boolean(r.checkIn) && !r.checkOut;
        const puedePagar = r.estado !== "CANCELADA" && r.saldoPendiente > 0;
        return (
            <div className="flex justify-end gap-1">
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Ver detalle"
                    title="Ver detalle"
                    onClick={() => setAccion({ tipo: "detalle", reserva: r })}
                >
                    <Eye />
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Más acciones de la reserva de ${r.huespedNombre}`}
                        >
                            <MoreHorizontal />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        {r.estado === "PENDIENTE" && (
                            <DropdownMenuItem
                                onSelect={() =>
                                    confirmar.mutate(r.id, {
                                        onSuccess: () =>
                                            toast.success(
                                                "Reserva confirmada correctamente.",
                                            ),
                                    })
                                }
                            >
                                <CircleCheck /> Confirmar
                            </DropdownMenuItem>
                        )}
                        {activa && !r.checkIn && (
                            <DropdownMenuItem
                                onSelect={() =>
                                    setAccion({ tipo: "form", reserva: r })
                                }
                            >
                                <Pencil /> Editar
                            </DropdownMenuItem>
                        )}
                        {puedeCheckIn && (
                            <DropdownMenuItem
                                onSelect={() =>
                                    setAccion({ tipo: "checkin", reserva: r })
                                }
                            >
                                <LogIn /> Registrar check-in
                            </DropdownMenuItem>
                        )}
                        {puedeCheckOut && (
                            <DropdownMenuItem
                                onSelect={() =>
                                    setAccion({ tipo: "checkout", reserva: r })
                                }
                            >
                                <LogOut /> Registrar check-out
                            </DropdownMenuItem>
                        )}
                        {puedePagar && (
                            <DropdownMenuItem
                                onSelect={() =>
                                    setAccion({ tipo: "pago", reserva: r })
                                }
                            >
                                <Banknote /> Registrar pago
                            </DropdownMenuItem>
                        )}
                        {activa && !r.checkIn && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    variant="destructive"
                                    onSelect={() =>
                                        setAccion({
                                            tipo: "cancelar",
                                            reserva: r,
                                        })
                                    }
                                >
                                    <Ban /> Cancelar reserva
                                </DropdownMenuItem>
                            </>
                        )}
                        {!activa && !puedePagar && (
                            <DropdownMenuItem disabled>
                                Sin acciones disponibles
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        );
    }

    return (
        <div>
            <PageHeader
                title="Reservas"
                description="Consulta, registro y gestión del ciclo de vida de las reservas."
                actions={
                    <Button
                        onClick={() =>
                            setAccion({ tipo: "form", reserva: null })
                        }
                    >
                        <Plus /> Nueva reserva
                    </Button>
                }
            />

            <div className="mb-4 flex flex-wrap items-end gap-3">
                <div className="grid min-w-60 flex-1 gap-1.5">
                    <Label htmlFor="res-buscar">Buscar</Label>
                    <Input
                        id="res-buscar"
                        type="search"
                        placeholder="Buscar por código, huésped o documento..."
                        value={q}
                        onChange={(e) => filtro(setQ)(e.target.value)}
                    />
                </div>
                <div className="grid w-40 gap-1.5">
                    <Label htmlFor="res-f-estado">Estado</Label>
                    <NativeSelect
                        id="res-f-estado"
                        value={estado}
                        onChange={(e) => filtro(setEstado)(e.target.value)}
                    >
                        <option value="">Todas</option>
                        {ESTADOS_RESERVA.map((s) => (
                            <option key={s} value={s}>
                                {humanize(s)}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="res-f-desde">Desde</Label>
                    <Input
                        id="res-f-desde"
                        type="date"
                        value={desde}
                        onChange={(e) => filtro(setDesde)(e.target.value)}
                    />
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="res-f-hasta">Hasta</Label>
                    <Input
                        id="res-f-hasta"
                        type="date"
                        min={desde || undefined}
                        value={hasta}
                        aria-invalid={rangoInvalido}
                        onChange={(e) => filtro(setHasta)(e.target.value)}
                    />
                </div>
                {(q || estado || desde || hasta) && (
                    <Button
                        variant="ghost"
                        onClick={() => {
                            setQ("");
                            setEstado("");
                            setDesde("");
                            setHasta("");
                            setPage(1);
                        }}
                    >
                        Limpiar filtros
                    </Button>
                )}
            </div>
            {rangoInvalido && (
                <p role="alert" className="mb-3 text-destructive text-sm">
                    La fecha Hasta debe ser mayor o igual que la fecha Desde.
                </p>
            )}

            <DataGrid
                columns={columns}
                rows={data?.items}
                loading={list.isLoading}
                empty="No se encontraron reservas con los filtros indicados."
                page={data?.page ?? page}
                pageCount={data?.pageCount ?? 1}
                total={data?.total}
                onPageChange={setPage}
            />

            {accion?.tipo === "form" && (
                <ReservaFormDialog
                    key={accion.reserva?.id ?? "nueva"}
                    reserva={accion.reserva}
                    onOpenChange={(o) => !o && close()}
                />
            )}
            {accion?.tipo === "detalle" && (
                <ReservaDetalleDialog
                    reserva={accion.reserva}
                    onOpenChange={(o) => !o && close()}
                    onPagar={() =>
                        setAccion({ tipo: "pago", reserva: accion.reserva })
                    }
                />
            )}
            {accion?.tipo === "pago" && (
                <PagoDialog
                    reserva={accion.reserva}
                    onOpenChange={(o) => !o && close()}
                />
            )}
            {accion?.tipo === "checkout" && (
                <CheckOutDialog
                    reserva={accion.reserva}
                    onOpenChange={(o) => !o && close()}
                />
            )}
            {accion?.tipo === "checkin" && (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => !o && close()}
                    title="Registrar check-in"
                    description={`Se registrará el ingreso de ${accion.reserva.huespedNombre} a la habitación ${accion.reserva.habitacionNumero} con fecha y hora actuales, y la habitación se marcará como Ocupada.`}
                    confirmLabel="Confirmar check-in"
                    pending={checkIn.isPending}
                    onConfirm={() =>
                        checkIn.mutate(accion.reserva.id, {
                            onSuccess: () => {
                                toast.success(
                                    "Check-in registrado. La habitación se marcó como Ocupada.",
                                );
                                close();
                            },
                            onError: close,
                        })
                    }
                />
            )}
            {accion?.tipo === "cancelar" && (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => !o && close()}
                    title="Cancelar reserva"
                    description="¿Cancelar la reserva? Esta acción cambiará el estado a Cancelada."
                    confirmLabel="Cancelar reserva"
                    destructive
                    pending={cancelar.isPending}
                    onConfirm={() =>
                        cancelar.mutate(
                            {
                                id: accion.reserva.id,
                                confirmado:
                                    accion.reserva.estado === "CONFIRMADA",
                            },
                            {
                                onSuccess: () => {
                                    toast.success(
                                        "Reserva cancelada correctamente.",
                                    );
                                    close();
                                },
                                onError: close,
                            },
                        )
                    }
                />
            )}
        </div>
    );
}
