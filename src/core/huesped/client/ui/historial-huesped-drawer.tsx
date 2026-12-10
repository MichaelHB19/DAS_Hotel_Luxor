"use client";

import { useHuespedes } from "@/core/huesped/client/hooks";
import type { Huesped } from "@/core/huesped/domain/types";
import { DataGrid } from "@/frontend/components/app/data-grid";
import { StatusBadge } from "@/frontend/components/app/status-badge";
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
} from "@/frontend/components/ui/drawer";
import { formatShortDate } from "@/frontend/lib/format";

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
