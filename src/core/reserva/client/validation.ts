import { z } from "zod";
import {
    createReservaSchema,
    origenReservaSchema,
} from "@/core/reserva/domain/schemas";

/** Formulario de reserva: esquema de dominio + mensajes de UI y regla AVI_0003 (salida > ingreso). */
export const reservaFormSchema = createReservaSchema
    .extend({
        // Sin `default` para que entrada y salida del formulario coincidan.
        estado: z.enum(["PENDIENTE", "CONFIRMADA"]),
        origen: origenReservaSchema,
        comision: z
            .number("Comisión inválida")
            .min(0, "Debe ser mayor o igual a 0"),
        huespedId: createReservaSchema.shape.huespedId.min(
            1,
            "Seleccione un huésped",
        ),
        habitacionId: createReservaSchema.shape.habitacionId.min(
            1,
            "Seleccione una habitación disponible",
        ),
    })
    .superRefine((v, ctx) => {
        if (
            v.fechaIngreso &&
            v.fechaSalida &&
            v.fechaSalida <= v.fechaIngreso
        ) {
            ctx.addIssue({
                code: "custom",
                path: ["fechaSalida"],
                message:
                    "La fecha de salida debe ser posterior a la fecha de ingreso.",
            });
        }
    });

export type ReservaFormValues = z.infer<typeof reservaFormSchema>;
