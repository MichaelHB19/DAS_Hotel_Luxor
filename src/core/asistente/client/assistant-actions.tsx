"use client";

import { useHumanInTheLoop } from "@copilotkit/react-core/v2";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { z } from "zod";
import { Button } from "@/frontend/components/ui/button";
import { apiErrorMessage } from "@/frontend/lib/api-error";
import { useElysia } from "@/frontend/lib/eden";

type Fila = [etiqueta: string, valor: ReactNode];

/** Tarjeta de aprobación: el modelo propone, la persona decide (human-in-the-loop). */
function Aprobacion({
    titulo,
    filas,
    estado,
    ejecutar,
    responder,
}: {
    titulo: string;
    filas: Fila[];
    estado: "inProgress" | "executing" | "complete";
    ejecutar: () => Promise<unknown>;
    responder?: (resultado: string) => void;
}) {
    const [fase, setFase] = useState<
        "pendiente" | "ejecutando" | "hecho" | "rechazado" | "error"
    >("pendiente");
    const [detalle, setDetalle] = useState("");
    const aprobar = async () => {
        setFase("ejecutando");
        try {
            const r = await ejecutar();
            setFase("hecho");
            responder?.(JSON.stringify({ ok: true, resultado: r }));
        } catch (e) {
            const m = apiErrorMessage(e);
            setDetalle(m);
            setFase("error");
            responder?.(JSON.stringify({ ok: false, error: m }));
        }
    };
    const rechazar = () => {
        setFase("rechazado");
        responder?.(
            JSON.stringify({
                ok: false,
                error: "El usuario rechazó la operación.",
            }),
        );
    };
    return (
        <div className="my-2 rounded-lg border bg-card p-3 text-card-foreground text-sm shadow-xs">
            <div className="mb-2 font-medium">{titulo}</div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                {filas.map(([k, v]) => (
                    <div key={k} className="contents">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd>{v}</dd>
                    </div>
                ))}
            </dl>
            <div className="mt-3 flex items-center gap-2">
                {estado === "executing" && fase === "pendiente" && (
                    <>
                        <Button size="sm" onClick={aprobar}>
                            Aprobar
                        </Button>
                        <Button size="sm" variant="outline" onClick={rechazar}>
                            Rechazar
                        </Button>
                    </>
                )}
                {fase === "ejecutando" && (
                    <span className="text-muted-foreground">Registrando…</span>
                )}
                {fase === "hecho" && (
                    <span className="text-emerald-600">
                        ✔ Operación registrada
                    </span>
                )}
                {fase === "rechazado" && (
                    <span className="text-muted-foreground">
                        Operación rechazada
                    </span>
                )}
                {fase === "error" && (
                    <span className="text-destructive">✖ {detalle}</span>
                )}
                {estado === "inProgress" && (
                    <span className="text-muted-foreground">
                        Preparando propuesta…
                    </span>
                )}
            </div>
        </div>
    );
}

/**
 * Acciones de ESCRITURA del asistente (human-in-the-loop). El modelo propone; se ejecutan en el
 * navegador con la sesión de la persona (mismos endpoints, permisos y reglas que la pantalla)
 * y solo tras su aprobación explícita.
 */
export function AssistantActions() {
    const api = useElysia();
    const qc = useQueryClient();
    const router = useRouter();
    // biome-ignore lint/suspicious/noExplicitAny: el proxy de Eden se invoca con cuerpos ya validados por el servidor
    const call = async (fn: () => Promise<any>) => {
        const r = await fn();
        void qc.invalidateQueries();
        router.refresh();
        return r?.response ?? r;
    };

    useHumanInTheLoop({
        name: "registrar_huesped",
        description:
            "Propone registrar un huésped nuevo. Requiere aprobación del usuario.",
        parameters: z.object({
            tipoDocumento: z.enum(["DNI", "PASAPORTE", "CARNE_EXTRANJERIA"]),
            numDocumento: z.string().describe("DNI: 8 dígitos"),
            nombres: z.string(),
            apellidos: z.string(),
            nacionalidad: z.string(),
            sexo: z.enum(["MASCULINO", "FEMENINO"]),
            telefono: z.string().describe("9 dígitos"),
            correo: z.string().optional(),
            procedencia: z.string().optional(),
        }),
        render: ({ args, status, respond }) => (
            <Aprobacion
                titulo="Registrar huésped"
                estado={status}
                responder={respond}
                filas={[
                    ["Nombre", `${args.nombres ?? ""} ${args.apellidos ?? ""}`],
                    [
                        "Documento",
                        `${args.tipoDocumento ?? ""} ${args.numDocumento ?? ""}`,
                    ],
                    ["Nacionalidad", args.nacionalidad ?? ""],
                    ["Teléfono", args.telefono ?? ""],
                ]}
                ejecutar={() =>
                    call(() =>
                        api.huespedes.post
                            .mutationOptions()
                            .mutationFn?.(args as never),
                    )
                }
            />
        ),
    });

    useHumanInTheLoop({
        name: "crear_reserva",
        description:
            "Propone crear una reserva (usa ids reales de huésped y habitación obtenidos con las herramientas de consulta). Requiere aprobación.",
        parameters: z.object({
            huespedId: z.string(),
            habitacionId: z.string(),
            fechaIngreso: z.string().describe("AAAA-MM-DD"),
            fechaSalida: z.string().describe("AAAA-MM-DD"),
            estado: z.enum(["PENDIENTE", "CONFIRMADA"]).optional(),
            origen: z.enum(["DIRECTO", "BOOKING", "AIRBNB"]).optional(),
            comision: z
                .number()
                .optional()
                .describe("Solo Booking/Airbnb, en soles"),
            resumen: z
                .string()
                .optional()
                .describe(
                    "Texto corto para mostrar: huésped, habitación e importe",
                ),
        }),
        render: ({ args, status, respond }) => {
            const { resumen, ...body } = args as Record<string, unknown>;
            return (
                <Aprobacion
                    titulo="Crear reserva"
                    estado={status}
                    responder={respond}
                    filas={[
                        ["Detalle", String(resumen ?? "")],
                        [
                            "Fechas",
                            `${args.fechaIngreso ?? ""} → ${args.fechaSalida ?? ""}`,
                        ],
                        ["Estado inicial", String(args.estado ?? "PENDIENTE")],
                        ["Origen", String(args.origen ?? "DIRECTO")],
                    ]}
                    ejecutar={() =>
                        call(() =>
                            api.reservas.post.mutationOptions().mutationFn?.({
                                origen: "DIRECTO",
                                comision: 0,
                                ...body,
                            } as never),
                        )
                    }
                />
            );
        },
    });

    useHumanInTheLoop({
        name: "confirmar_reserva",
        description:
            "Propone confirmar una reserva Pendiente. Requiere aprobación del usuario.",
        parameters: z.object({
            reservaId: z.string().describe("Id de la reserva"),
        }),
        render: ({ args, status, respond }) => (
            <Aprobacion
                titulo="Confirmar reserva"
                estado={status}
                responder={respond}
                filas={[["Reserva", String(args.reservaId ?? "")]]}
                ejecutar={() =>
                    call(() =>
                        api
                            .reservas({ id: String(args.reservaId) })
                            .confirmar.post.mutationOptions()
                            .mutationFn?.(undefined as never),
                    )
                }
            />
        ),
    });

    useHumanInTheLoop({
        name: "cancelar_reserva",
        description:
            "Propone cancelar una reserva Pendiente o Confirmada. Requiere aprobación del usuario.",
        parameters: z.object({
            reservaId: z.string().describe("Id de la reserva"),
        }),
        render: ({ args, status, respond }) => (
            <Aprobacion
                titulo="Cancelar reserva"
                estado={status}
                responder={respond}
                filas={[["Reserva", String(args.reservaId ?? "")]]}
                ejecutar={() =>
                    call(() =>
                        api
                            .reservas({ id: String(args.reservaId) })
                            .cancelar.post.mutationOptions()
                            .mutationFn?.({ confirmado: true } as never),
                    )
                }
            />
        ),
    });

    useHumanInTheLoop({
        name: "registrar_check_in",
        description:
            "Propone registrar el ingreso (check-in) de una reserva Confirmada. Requiere aprobación del usuario.",
        parameters: z.object({
            reservaId: z.string().describe("Id de la reserva"),
        }),
        render: ({ args, status, respond }) => (
            <Aprobacion
                titulo="Registrar check-in"
                estado={status}
                responder={respond}
                filas={[["Reserva", String(args.reservaId ?? "")]]}
                ejecutar={() =>
                    call(() =>
                        api
                            .reservas({ id: String(args.reservaId) })
                            ["check-in"].post.mutationOptions()
                            .mutationFn?.(undefined as never),
                    )
                }
            />
        ),
    });

    useHumanInTheLoop({
        name: "registrar_check_out",
        description:
            "Propone registrar la salida (check-out); la reserva debe estar totalmente pagada. Requiere aprobación del usuario.",
        parameters: z.object({
            reservaId: z.string().describe("Id de la reserva"),
            observaciones: z.string().optional(),
        }),
        render: ({ args, status, respond }) => (
            <Aprobacion
                titulo="Registrar check-out"
                estado={status}
                responder={respond}
                filas={[
                    ["Reserva", String(args.reservaId ?? "")],
                    ["Observaciones", String(args.observaciones ?? "—")],
                ]}
                ejecutar={() =>
                    call(() =>
                        api
                            .reservas({ id: String(args.reservaId) })
                            ["check-out"].post.mutationOptions()
                            .mutationFn?.({
                                observaciones: args.observaciones,
                            } as never),
                    )
                }
            />
        ),
    });

    useHumanInTheLoop({
        name: "registrar_pago",
        description:
            "Propone registrar un pago de una reserva (EFECTIVO o TRANSFERENCIA). Requiere aprobación.",
        parameters: z.object({
            reservaId: z.string(),
            monto: z.number().describe("Soles, máx. 2 decimales"),
            modalidadPago: z.enum(["EFECTIVO", "TRANSFERENCIA"]),
            numOperacion: z
                .string()
                .optional()
                .describe("Obligatorio en transferencia"),
            entidadBancaria: z
                .string()
                .optional()
                .describe("Obligatorio en transferencia"),
            fechaAcreditacion: z
                .string()
                .optional()
                .describe("AAAA-MM-DD, obligatorio en transferencia"),
        }),
        render: ({ args, status, respond }) => (
            <Aprobacion
                titulo="Registrar pago"
                estado={status}
                responder={respond}
                filas={[
                    ["Reserva", String(args.reservaId ?? "")],
                    ["Monto", `S/ ${Number(args.monto ?? 0).toFixed(2)}`],
                    ["Modalidad", String(args.modalidadPago ?? "")],
                    ...(args.modalidadPago === "TRANSFERENCIA"
                        ? ([
                              [
                                  "Operación",
                                  `${args.numOperacion ?? ""} · ${args.entidadBancaria ?? ""} · ${args.fechaAcreditacion ?? ""}`,
                              ],
                          ] as Fila[])
                        : []),
                ]}
                ejecutar={() =>
                    call(() =>
                        api.pagos.post
                            .mutationOptions()
                            .mutationFn?.(args as never),
                    )
                }
            />
        ),
    });

    return null;
}
