"use client";

import { useHuespedes } from "@/core/huesped/client/hooks";
import type { Huesped } from "@/core/huesped/domain/types";
import { DataGrid } from "@/frontend/components/app/data-grid";
import { humanize, StatusBadge } from "@/frontend/components/app/status-badge";
import { Avatar } from "@/frontend/components/arc/avatar/avatar";
import { Timeline } from "@/frontend/components/motion/timeline";
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
} from "@/frontend/components/ui/drawer";
import { formatShortDate } from "@/frontend/lib/format";

const formatoTarjeta = new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
});

export function HistorialHuespedDrawer({
    huesped,
    onClose,
}: {
    huesped: Huesped;
    onClose: () => void;
}) {
    const { useHistorial } = useHuespedes();
    const query = useHistorial(huesped.id);
    const data = query.data?.response;
    const estadias = data?.estadias ?? [];
    const ultima = estadias[0];

    return (
        <Drawer open onOpenChange={(o) => !o && onClose()} direction="right">
            <DrawerContent className="sm:max-w-2xl">
                <DrawerHeader>
                    <DrawerTitle>
                        Historial de {huesped.nombres} {huesped.apellidos}
                    </DrawerTitle>
                    <DrawerDescription>
                        Documento {huesped.numDocumento} · Solo lectura
                    </DrawerDescription>
                </DrawerHeader>
                <div className="flex flex-col gap-4 overflow-y-auto p-4">
                    <div className="flex flex-wrap items-center gap-4 text-sm">
                        <Avatar
                            name={`${huesped.nombres} ${huesped.apellidos}`}
                            size="lg"
                        />
                        <span>
                            Visitas:{" "}
                            <strong>
                                {data?.huesped.frecuenciaVisitas ??
                                    huesped.frecuenciaVisitas}
                            </strong>
                        </span>
                        <StatusBadge
                            value={data?.huesped.categoria ?? huesped.categoria}
                        />
                        {ultima && (
                            <span>
                                Última estadía:{" "}
                                {formatShortDate(ultima.fechaSalida)}
                            </span>
                        )}
                    </div>
                    {estadias.length > 0 && (
                        <Timeline
                            aria-label="Línea de tiempo de estadías"
                            height={260}
                            itemWidth={260}
                            years={false}
                            cables={false}
                            formatDate={(d) => formatoTarjeta.format(d)}
                            labels={{
                                label: "Línea de tiempo de estadías",
                                hint: "Use las flechas izquierda y derecha para moverse entre estadías.",
                            }}
                            events={estadias.map((e) => ({
                                id: e.id,
                                date: e.fechaSalida,
                                title: `Habitación ${humanize(e.tipoHabitacion)}`,
                                media: (
                                    <p className="p-3 text-sm">
                                        {formatShortDate(e.fechaIngreso)} al{" "}
                                        {formatShortDate(e.fechaSalida)}
                                        <br />
                                        <span className="text-muted-foreground">
                                            {e.observaciones ??
                                                "Sin observaciones"}
                                        </span>
                                    </p>
                                ),
                            }))}
                        />
                    )}
                    <DataGrid
                        loading={query.isLoading}
                        rows={query.isLoading ? undefined : estadias}
                        empty="Este huésped aún no tiene estadías concluidas."
                        columns={[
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
                                cell: (e) => (
                                    <StatusBadge value={e.tipoHabitacion} />
                                ),
                            },
                            {
                                key: "obs",
                                header: "Observaciones",
                                cell: (e) => e.observaciones ?? "—",
                            },
                        ]}
                    />
                </div>
            </DrawerContent>
        </Drawer>
    );
}
