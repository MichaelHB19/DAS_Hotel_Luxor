"use client";

import type { ReactNode } from "react";
import type { Pago } from "@/core/pago/domain/types";
import { useReservas } from "@/core/reserva/client/hooks";
import type { Reserva } from "@/core/reserva/domain/types";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { humanize, StatusBadge } from "@/frontend/components/app/status-badge";
import { Button } from "@/frontend/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/frontend/components/ui/dialog";
import { formatMoney, formatShortDate } from "@/frontend/lib/format";

const Dato = ({ label, children }: { label: string; children: ReactNode }) => (
    <div>
        <dt className="text-muted-foreground text-xs">{label}</dt>
        <dd className="font-medium text-sm">{children}</dd>
    </div>
);

const fechaHora = (iso: string | null) =>
    iso
        ? `${formatShortDate(iso)} ${iso.length > 10 ? iso.slice(11, 16) : ""}`.trim()
        : "—";

const PAGO_COLUMNS: Column<Pago>[] = [
    { key: "fecha", header: "Fecha", cell: (p) => formatShortDate(p.fecha) },
    {
        key: "modalidad",
        header: "Modalidad",
        cell: (p) => humanize(p.modalidadPago),
    },
    { key: "op", header: "N° operación", cell: (p) => p.numOperacion ?? "—" },
    {
        key: "monto",
        header: "Monto",
        cell: (p) => formatMoney(p.monto),
        className: "text-right",
    },
];

/** Detalle de reserva (WIR_0015): datos, saldo destacado y pagos registrados. */
export function ReservaDetalleDialog({
    reserva,
    onOpenChange,
    onPagar,
}: {
    reserva: Reserva;
    onOpenChange: (open: boolean) => void;
    onPagar?: () => void;
}) {
    const { usePagos } = useReservas();
    const pagos = usePagos({
        reservaId: reserva.id,
        page: 1,
        perPage: 100,
        q: "",
    });
    const puedePagar =
        reserva.estado !== "CANCELADA" && reserva.saldoPendiente > 0 && onPagar;

    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        Detalle de reserva{" "}
                        <StatusBadge value={reserva.estado} />
                    </DialogTitle>
                    <DialogDescription>Reserva {reserva.id}</DialogDescription>
                </DialogHeader>

                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <Dato label="Huésped">{reserva.huespedNombre}</Dato>
                    <Dato label="Documento">{reserva.huespedDocumento}</Dato>
                    <Dato label="Habitación">
                        {reserva.habitacionNumero} ·{" "}
                        {humanize(reserva.habitacionTipo)}
                    </Dato>
                    <Dato label="Ingreso">
                        {formatShortDate(reserva.fechaIngreso)}
                    </Dato>
                    <Dato label="Salida">
                        {formatShortDate(reserva.fechaSalida)}
                    </Dato>
                    <Dato label="Noches">{reserva.numNoches}</Dato>
                    <Dato label="Tarifa por noche">
                        {formatMoney(reserva.tarifaNoche)}
                    </Dato>
                    <Dato label="Origen">{humanize(reserva.origen)}</Dato>
                    <Dato label="Comisión">
                        {formatMoney(reserva.comision)}
                    </Dato>
                    <Dato label="Check-in">{fechaHora(reserva.checkIn)}</Dato>
                    <Dato label="Check-out">{fechaHora(reserva.checkOut)}</Dato>
                    {reserva.fechaCancelacion && (
                        <Dato label="Cancelada el">
                            {fechaHora(reserva.fechaCancelacion)}
                        </Dato>
                    )}
                </dl>

                <div className="grid grid-cols-3 gap-3 rounded-lg border p-4 text-center">
                    <div>
                        <div className="text-muted-foreground text-xs">
                            Importe total
                        </div>
                        <div className="font-semibold">
                            {formatMoney(reserva.importeTotal)}
                        </div>
                    </div>
                    <div>
                        <div className="text-muted-foreground text-xs">
                            Pagado
                        </div>
                        <div className="font-semibold">
                            {formatMoney(reserva.pagado)}
                        </div>
                    </div>
                    <div>
                        <div className="text-muted-foreground text-xs">
                            Saldo pendiente
                        </div>
                        <div
                            className={`font-bold text-xl ${reserva.saldoPendiente > 0 ? "text-destructive" : "text-emerald-700 dark:text-emerald-300"}`}
                        >
                            {formatMoney(reserva.saldoPendiente)}
                        </div>
                    </div>
                </div>

                <section
                    aria-label="Pagos de la reserva"
                    className="grid gap-2"
                >
                    <h3 className="font-medium text-sm">Pagos registrados</h3>
                    <DataGrid
                        columns={PAGO_COLUMNS}
                        rows={pagos.data?.response.items}
                        loading={pagos.isLoading}
                        empty="Aún no hay pagos registrados."
                    />
                </section>

                <DialogFooter>
                    {puedePagar && (
                        <Button onClick={onPagar}>Registrar pago</Button>
                    )}
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        Cerrar
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
