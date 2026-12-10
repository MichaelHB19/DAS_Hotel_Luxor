"use client";

import { toast } from "sonner";
import { z } from "zod";
import { useReservas } from "@/core/reserva/client/hooks";
import type { Reserva } from "@/core/reserva/domain/types";
import { Button } from "@/frontend/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/frontend/components/ui/field";
import { Textarea } from "@/frontend/components/ui/textarea";
import { useAppForm } from "@/frontend/hooks/use-tanstack-form";
import { formatMoney, formatShortDate } from "@/frontend/lib/format";
import { getFieldErrors } from "./form-utils";

const checkOutFormSchema = z.object({
    observaciones: z.string().trim().max(500, "Máximo 500 caracteres"),
});

/** Check-out (WIR_0017) con observaciones opcionales. */
export function CheckOutDialog({
    reserva,
    onOpenChange,
}: {
    reserva: Reserva;
    onOpenChange: (open: boolean) => void;
}) {
    const { useCheckOut } = useReservas();
    const checkOut = useCheckOut();

    const form = useAppForm({
        defaultValues: { observaciones: "" },
        validators: { onChange: checkOutFormSchema },
        onSubmit: async ({ value }) => {
            await checkOut.mutateAsync({
                id: reserva.id,
                observaciones: value.observaciones || undefined,
            });
            toast.success(
                "Check-out registrado. Habitación liberada y disponible.",
            );
            onOpenChange(false);
        },
    });

    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Registrar check-out</DialogTitle>
                    <DialogDescription>
                        {reserva.huespedNombre} · Habitación{" "}
                        {reserva.habitacionNumero} ·{" "}
                        {formatShortDate(reserva.fechaIngreso)} al{" "}
                        {formatShortDate(reserva.fechaSalida)} · Importe{" "}
                        {formatMoney(reserva.importeTotal)} · Saldo{" "}
                        {formatMoney(reserva.saldoPendiente)}
                    </DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.handleSubmit();
                    }}
                >
                    <form.Field name="observaciones">
                        {(field) => (
                            <Field data-invalid={!field.state.meta.isValid}>
                                <FieldLabel htmlFor="co-obs">
                                    Observaciones (opcional)
                                </FieldLabel>
                                <Textarea
                                    id="co-obs"
                                    rows={3}
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(e) =>
                                        field.handleChange(e.target.value)
                                    }
                                />
                                {!field.state.meta.isValid && (
                                    <FieldError
                                        errors={getFieldErrors(field)}
                                    />
                                )}
                            </Field>
                        )}
                    </form.Field>
                    <DialogFooter className="mt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={checkOut.isPending}
                        >
                            Cancelar
                        </Button>
                        <form.Subscribe selector={(s) => s.canSubmit}>
                            {(canSubmit) => (
                                <Button
                                    type="submit"
                                    disabled={!canSubmit || checkOut.isPending}
                                >
                                    {checkOut.isPending
                                        ? "Procesando…"
                                        : "Cerrar cuenta y check-out"}
                                </Button>
                            )}
                        </form.Subscribe>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
