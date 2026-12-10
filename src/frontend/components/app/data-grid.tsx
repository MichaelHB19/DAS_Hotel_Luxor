"use client";

import type { ReactNode } from "react";
import { EmptyState } from "@/frontend/components/arc/empty-state/empty-state";
import { Pagination } from "@/frontend/components/arc/pagination/pagination";
import { Skeleton } from "@/frontend/components/ui/skeleton";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/frontend/components/ui/table";
import { cn } from "@/frontend/lib/utils";

export type Column<T> = {
    key: string;
    header: string;
    cell: (row: T) => ReactNode;
    className?: string;
};

/** Tabla simple con estados de carga y vacío, y paginación del servidor. */
export function DataGrid<T extends { id: string }>({
    columns,
    rows,
    loading,
    empty = "No hay registros para mostrar.",
    page,
    pageCount,
    total,
    onPageChange,
}: {
    columns: Column<T>[];
    rows: T[] | undefined;
    loading?: boolean;
    empty?: string;
    page?: number;
    pageCount?: number;
    total?: number;
    onPageChange?: (page: number) => void;
}) {
    return (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-[var(--shadow-soft)]">
            <Table>
                <TableHeader>
                    <TableRow>
                        {columns.map((c) => (
                            <TableHead key={c.key} className={c.className}>
                                {c.header}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading && !rows ? (
                        Array.from({ length: 5 }, (_, i) => (
                            <TableRow key={`sk-${i.toString()}`}>
                                {columns.map((c) => (
                                    <TableCell key={c.key}>
                                        <Skeleton className="h-4 w-full" />
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))
                    ) : rows?.length ? (
                        rows.map((r) => (
                            <TableRow key={r.id}>
                                {columns.map((c) => (
                                    <TableCell
                                        key={c.key}
                                        className={c.className}
                                    >
                                        {c.cell(r)}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell
                                colSpan={columns.length}
                                className="py-6"
                            >
                                <EmptyState
                                    title="Sin registros"
                                    description={empty}
                                />
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
            {page !== undefined && pageCount !== undefined && onPageChange && (
                <div className="flex items-center justify-between border-t px-4 py-2 text-muted-foreground text-sm">
                    <span>
                        {total !== undefined
                            ? `${total} registro${total === 1 ? "" : "s"}`
                            : ""}
                    </span>
                    <Pagination
                        page={page}
                        pageCount={Math.max(pageCount, 1)}
                        onPageChange={onPageChange}
                        label="Paginación de la tabla"
                    />
                </div>
            )}
        </div>
    );
}

export const cellMuted = (s: ReactNode) => (
    <span className={cn("text-muted-foreground")}>{s}</span>
);
