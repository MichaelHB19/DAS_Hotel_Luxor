"use client";

import { type ReactNode, useState } from "react";
import { useReservas } from "@/core/reserva/client/hooks";
import type { Reserva } from "@/core/reserva/domain/types";
import { humanize, StatusBadge } from "@/frontend/components/app/status-badge";
import { Timeline } from "@/frontend/components/arc/timeline/timeline";
import { Button } from "@/frontend/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Skeleton } from "@/frontend/components/ui/skeleton";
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
    const [ahora] = useState(() => Date.now());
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
                            className={`font-bold text-xl ${reserva.saldoPendiente > 0 ? "text-destructive" : "text-emerald-700"}`}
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
                    {pagos.isLoading ? (
                        <Skeleton className="h-16 w-full" />
                    ) : pagos.data?.response.items.length ? (
                        <Timeline
                            label="Pagos de la reserva"
                            now={ahora}
                            locale="es-PE"
                            maxHeight={260}
                            events={pagos.data.response.items.map((p) => ({
                                id: p.id,
                                at:
                                    p.fecha.length > 10
                                        ? p.fecha
                                        : `${p.fecha}T12:00:00Z`,
                                actor: p.responsable,
                                title: `registró un pago de ${formatMoney(p.monto)} (${humanize(p.modalidadPago)})`,
                                meta:
                                    [
                                        p.numOperacion &&
                                            `Op. ${p.numOperacion}`,
                                        p.entidadBancaria,
                                    ]
                                        .filter(Boolean)
                                        .join(" · ") || undefined,
                                tone: "success" as const,
                            }))}
                        />
                    ) : (
                        <p className="text-muted-foreground text-sm">
                            Aún no hay pagos registrados.
                        </p>
                    )}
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
