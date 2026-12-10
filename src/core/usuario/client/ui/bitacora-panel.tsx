"use client";

import { useState } from "react";
import type { z } from "zod";
import { useUsuarios } from "@/core/usuario/client/hooks";
import type { bitacoraItemSchema } from "@/core/usuario/domain/schemas";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertIcon,
} from "@/frontend/components/motion/alert";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";

type Item = z.infer<typeof bitacoraItemSchema>;

const columns: Column<Item>[] = [
    {
        key: "fecha",
        header: "Fecha",
        cell: (r) => new Date(r.createdAt).toLocaleString("es-PE"),
    },
    { key: "usuario", header: "Usuario", cell: (r) => r.usuario },
    { key: "accion", header: "Acción", cell: (r) => r.accion },
    { key: "entidad", header: "Entidad", cell: (r) => r.entidad ?? "—" },
    { key: "detalle", header: "Detalle", cell: (r) => r.detalle ?? "—" },
];

export function BitacoraPanel() {
    const { useBitacora } = useUsuarios();
    const [texto, setTexto] = useState("");
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);
    const query = useBitacora({ q, page, perPage: 20 });
    const data = query.data?.response;

    return (
        <div className="space-y-4">
            <Alert variant="info" labels={{ dismiss: "Cerrar aviso" }}>
                <AlertIcon />
                <AlertContent>
                    <AlertDescription>
                        La bitácora es un registro de auditoría de solo lectura:
                        los eventos no pueden editarse ni eliminarse.
                    </AlertDescription>
                </AlertContent>
            </Alert>
            <form
                className="max-w-sm space-y-1.5"
                onSubmit={(e) => {
                    e.preventDefault();
                    setQ(texto.trim());
                    setPage(1);
                }}
            >
                <Label htmlFor="bitacora-q">Buscar en la bitácora</Label>
                <Input
                    id="bitacora-q"
                    type="search"
                    placeholder="Usuario, acción o detalle (Enter para buscar)"
                    value={texto}
                    onChange={(e) => {
                        setTexto(e.target.value);
                        if (e.target.value === "") {
                            setQ("");
                            setPage(1);
                        }
                    }}
                />
            </form>
            <DataGrid
                columns={columns}
                rows={data?.items}
                loading={query.isLoading}
                empty="No hay eventos en la bitácora."
                page={data?.page ?? page}
                pageCount={data?.pageCount ?? 1}
                total={data?.total}
                onPageChange={setPage}
            />
        </div>
    );
}
