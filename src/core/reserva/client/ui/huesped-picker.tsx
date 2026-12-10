"use client";

import { Plus, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import type { Huesped } from "@/core/huesped/domain/types";
import { useReservas } from "@/core/reserva/client/hooks";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { HuespedFormDialog } from "./huesped-form-dialog";

const nombreCompleto = (h: Huesped) => `${h.nombres} ${h.apellidos}`;

/** Busca un huésped por documento o nombre (GET /huespedes?q=) o registra uno nuevo. */
export function HuespedPicker({
    value,
    onChange,
}: {
    value: Huesped | null;
    onChange: (h: Huesped) => void;
}) {
    const { useHuespedes } = useReservas();
    const [q, setQ] = useState("");
    const [nuevo, setNuevo] = useState(false);
    const term = useDeferredValue(q.trim());
    const result = useHuespedes(
        { q: term, page: 1, perPage: 6, nacionalidad: "" },
        term.length >= 2,
    );
    const items = result.data?.response.items ?? [];

    return (
        <div className="grid gap-2">
            <Label htmlFor="res-huesped-q">
                Buscar huésped (documento o nombre) *
            </Label>
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                    <Input
                        id="res-huesped-q"
                        className="pl-8"
                        placeholder="Ej. 29374513 o Pérez"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        autoComplete="off"
                    />
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setNuevo(true)}
                >
                    <Plus /> Nuevo
                </Button>
            </div>
            {term.length >= 2 && (
                <ul
                    className="divide-y rounded-md border text-sm"
                    aria-label="Resultados de huéspedes"
                >
                    {result.isFetching && !result.data ? (
                        <li className="px-3 py-2 text-muted-foreground">
                            Buscando…
                        </li>
                    ) : items.length === 0 ? (
                        <li className="px-3 py-2 text-muted-foreground">
                            Sin resultados. Puede registrar un huésped nuevo.
                        </li>
                    ) : (
                        items.map((h) => (
                            <li key={h.id}>
                                <button
                                    type="button"
                                    className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-accent"
                                    onClick={() => {
                                        onChange(h);
                                        setQ("");
                                    }}
                                >
                                    <span>{nombreCompleto(h)}</span>
                                    <span className="text-muted-foreground">
                                        {h.tipoDocumento === "DNI"
                                            ? "DNI"
                                            : h.tipoDocumento === "PASAPORTE"
                                              ? "Pasaporte"
                                              : "CE"}{" "}
                                        {h.numDocumento}
                                    </span>
                                </button>
                            </li>
                        ))
                    )}
                </ul>
            )}
            {value && (
                <p className="text-sm" role="status">
                    Seleccionado: <strong>{nombreCompleto(value)}</strong> ·{" "}
                    {value.tipoDocumento} {value.numDocumento}
                </p>
            )}
            {nuevo && (
                <HuespedFormDialog
                    onOpenChange={(o) => !o && setNuevo(false)}
                    onCreated={onChange}
                />
            )}
        </div>
    );
}
