"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { useUsuarios } from "@/core/usuario/client/hooks";
import { BitacoraPanel } from "@/core/usuario/client/ui/bitacora-panel";
import { CrearUsuarioDialog } from "@/core/usuario/client/ui/crear-usuario-dialog";
import type { usuarioSchema } from "@/core/usuario/domain/schemas";
import { authClient } from "@/frontend/auth/auth";
import { ConfirmDialog } from "@/frontend/components/app/confirm-dialog";
import { type Column, DataGrid } from "@/frontend/components/app/data-grid";
import { NativeSelect } from "@/frontend/components/app/native-select";
import { PageHeader } from "@/frontend/components/app/page-header";
import {
    Tabs,
    TabsList,
    TabsTrigger,
} from "@/frontend/components/arc/tabs/tabs";
import { Badge } from "@/frontend/components/ui/badge";
import { Button } from "@/frontend/components/ui/button";
import { Switch } from "@/frontend/components/ui/switch";

type Usuario = z.infer<typeof usuarioSchema>;
type Tab = "usuarios" | "bitacora";

export function UsuariosView() {
    const { useList, useUpdate } = useUsuarios();
    const [tab, setTab] = useState<Tab>("usuarios");
    const [crear, setCrear] = useState(false);
    const [toggle, setToggle] = useState<Usuario | null>(null);
    const lista = useList();
    const actualizar = useUpdate();
    const session = authClient.useSession();
    const miId = session.data?.user.id;

    const columns: Column<Usuario>[] = [
        { key: "name", header: "Nombre", cell: (u) => u.name },
        { key: "email", header: "Correo", cell: (u) => u.email },
        {
            key: "rol",
            header: "Rol",
            cell: (u) => (
                <NativeSelect
                    aria-label={`Rol de ${u.name}`}
                    className="w-40"
                    value={u.rol}
                    disabled={u.id === miId || actualizar.isPending}
                    onChange={(e) =>
                        actualizar.mutate(
                            { id: u.id, rol: e.target.value as Usuario["rol"] },
                            {
                                onSuccess: () =>
                                    toast.success(
                                        "Rol actualizado correctamente.",
                                    ),
                            },
                        )
                    }
                >
                    <option value="administrador">Administrador</option>
                    <option value="gerente">Gerente</option>
                </NativeSelect>
            ),
        },
        {
            key: "activo",
            header: "Activo",
            cell: (u) => (
                <div className="flex items-center gap-2">
                    <Switch
                        checked={u.activo}
                        disabled={u.id === miId}
                        aria-label={`${u.activo ? "Desactivar" : "Activar"} a ${u.name}`}
                        onCheckedChange={() => setToggle(u)}
                    />
                    <Badge variant={u.activo ? "secondary" : "outline"}>
                        {u.activo ? "Activo" : "Inactivo"}
                    </Badge>
                </div>
            ),
        },
    ];

    return (
        <div>
            <PageHeader
                title="Usuarios y roles"
                description="Administre las cuentas del sistema y revise la bitácora de auditoría."
                actions={
                    tab === "usuarios" ? (
                        <Button onClick={() => setCrear(true)}>
                            Nuevo usuario
                        </Button>
                    ) : undefined
                }
            />

            <Tabs
                value={tab}
                onValueChange={(v) => setTab(v as Tab)}
                className="mb-5"
            >
                <TabsList aria-label="Secciones">
                    <TabsTrigger value="usuarios">Usuarios</TabsTrigger>
                    <TabsTrigger value="bitacora">Bitácora</TabsTrigger>
                </TabsList>
            </Tabs>

            {tab === "usuarios" ? (
                <div
                    role="tabpanel"
                    id="panel-usuarios"
                    aria-labelledby="tab-usuarios"
                    className="space-y-6"
                >
                    <DataGrid
                        columns={columns}
                        rows={lista.data?.response}
                        loading={lista.isLoading}
                        empty="No hay usuarios registrados."
                    />
                    <section
                        aria-labelledby="roles"
                        className="rounded-lg border bg-card p-4 text-sm"
                    >
                        <h2 id="roles" className="mb-2 font-semibold">
                            Qué puede hacer cada rol
                        </h2>
                        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                            <li>
                                <strong className="text-foreground">
                                    Administrador:
                                </strong>{" "}
                                acceso completo: reservas, check-in/out,
                                habitaciones, huéspedes, pagos, reportes
                                (incluido eliminarlos), estadísticas, usuarios y
                                bitácora.
                            </li>
                            <li>
                                <strong className="text-foreground">
                                    Gerente:
                                </strong>{" "}
                                hereda todo lo del Administrador excepto
                                eliminar reportes.
                            </li>
                        </ul>
                        <p className="mt-2 text-muted-foreground">
                            No puede desactivar ni cambiar el rol de su propia
                            cuenta, y siempre debe quedar al menos un
                            administrador activo.
                        </p>
                    </section>
                </div>
            ) : (
                <div
                    role="tabpanel"
                    id="panel-bitacora"
                    aria-labelledby="tab-bitacora"
                >
                    <BitacoraPanel />
                </div>
            )}

            {crear && <CrearUsuarioDialog open onOpenChange={setCrear} />}

            <ConfirmDialog
                open={toggle !== null}
                onOpenChange={(o) => !o && setToggle(null)}
                title={
                    toggle?.activo ? "Desactivar usuario" : "Activar usuario"
                }
                description={
                    toggle?.activo
                        ? `¿Desactivar la cuenta de ${toggle.name}? No podrá iniciar sesión.`
                        : `¿Activar la cuenta de ${toggle?.name}?`
                }
                confirmLabel={toggle?.activo ? "Desactivar" : "Activar"}
                destructive={toggle?.activo}
                pending={actualizar.isPending}
                onConfirm={() => {
                    if (!toggle) return;
                    actualizar.mutate(
                        { id: toggle.id, activo: !toggle.activo },
                        {
                            onSuccess: () =>
                                toast.success(
                                    toggle.activo
                                        ? "Usuario desactivado."
                                        : "Usuario activado.",
                                ),
                            onSettled: () => setToggle(null),
                        },
                    );
                }}
            />
        </div>
    );
}
