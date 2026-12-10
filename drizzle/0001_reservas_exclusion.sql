-- RV_007 / RNF-0005: última barrera contra el doble booking. Aunque dos transacciones
-- pasen la verificación de disponibilidad, la BD rechaza dos reservas activas
-- (Pendiente/Confirmada) que se solapen en la misma habitación.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "reservas"
  ADD CONSTRAINT "reservas_no_solapamiento"
  EXCLUDE USING gist (
    "habitacion_id" WITH =,
    daterange("fecha_ingreso", "fecha_salida", '[)') WITH &&
  ) WHERE ("estado" IN ('PENDIENTE', 'CONFIRMADA'));
