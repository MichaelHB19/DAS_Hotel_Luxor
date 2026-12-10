CREATE TYPE "public"."estado_habitacion" AS ENUM('DISPONIBLE', 'RESERVADA', 'OCUPADA', 'MANTENIMIENTO');--> statement-breakpoint
CREATE TYPE "public"."estado_reserva" AS ENUM('PENDIENTE', 'CONFIRMADA', 'CANCELADA', 'CONCLUIDA');--> statement-breakpoint
CREATE TYPE "public"."modalidad_pago" AS ENUM('EFECTIVO', 'TRANSFERENCIA');--> statement-breakpoint
CREATE TYPE "public"."origen_reserva" AS ENUM('DIRECTO', 'BOOKING', 'AIRBNB');--> statement-breakpoint
CREATE TYPE "public"."sexo" AS ENUM('MASCULINO', 'FEMENINO');--> statement-breakpoint
CREATE TYPE "public"."tipo_documento" AS ENUM('DNI', 'PASAPORTE', 'CARNE_EXTRANJERIA');--> statement-breakpoint
CREATE TYPE "public"."tipo_habitacion" AS ENUM('SIMPLE', 'MATRIMONIAL', 'DOBLE', 'TRIPLE', 'FAMILIAR', 'SUITE');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"impersonated_by" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" text,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bitacora" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"usuario" text NOT NULL,
	"accion" text NOT NULL,
	"entidad" text,
	"entidad_id" text,
	"detalle" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checkins" (
	"id" text PRIMARY KEY NOT NULL,
	"reserva_id" text NOT NULL,
	"fecha_hora_ingreso" timestamp DEFAULT now() NOT NULL,
	"fecha_hora_salida" timestamp,
	"registrado_por" text,
	CONSTRAINT "checkins_reserva_id_unique" UNIQUE("reserva_id"),
	CONSTRAINT "checkins_salida_ck" CHECK ("checkins"."fecha_hora_salida" is null or "checkins"."fecha_hora_salida" >= "checkins"."fecha_hora_ingreso")
);
--> statement-breakpoint
CREATE TABLE "estadisticas_historicas" (
	"id" text PRIMARY KEY NOT NULL,
	"periodo" text NOT NULL,
	"tasa_ocupacion" numeric(5, 2) NOT NULL,
	"ingresos" numeric(14, 2) NOT NULL,
	"total_huespedes" integer NOT NULL,
	"generado_por" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "estadisticas_historicas_periodo_unique" UNIQUE("periodo")
);
--> statement-breakpoint
CREATE TABLE "habitaciones" (
	"id" text PRIMARY KEY NOT NULL,
	"numero" text NOT NULL,
	"tipo" "tipo_habitacion" NOT NULL,
	"capacidad_maxima" integer NOT NULL,
	"tarifa_base" numeric(10, 2) NOT NULL,
	"piso" text NOT NULL,
	"estado" "estado_habitacion" DEFAULT 'DISPONIBLE' NOT NULL,
	"descripcion" text,
	"observaciones" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "habitaciones_numero_unique" UNIQUE("numero"),
	CONSTRAINT "habitaciones_capacidad_ck" CHECK ("habitaciones"."capacidad_maxima" > 0),
	CONSTRAINT "habitaciones_tarifa_ck" CHECK ("habitaciones"."tarifa_base" >= 0)
);
--> statement-breakpoint
CREATE TABLE "historial" (
	"id" text PRIMARY KEY NOT NULL,
	"huesped_id" text NOT NULL,
	"reserva_id" text NOT NULL,
	"fecha_ingreso" date NOT NULL,
	"fecha_salida" date NOT NULL,
	"tipo_habitacion" text NOT NULL,
	"observaciones" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "historial_reserva_id_unique" UNIQUE("reserva_id"),
	CONSTRAINT "historial_fechas_ck" CHECK ("historial"."fecha_salida" >= "historial"."fecha_ingreso")
);
--> statement-breakpoint
CREATE TABLE "huespedes" (
	"id" text PRIMARY KEY NOT NULL,
	"tipo_documento" "tipo_documento" NOT NULL,
	"num_documento" text NOT NULL,
	"nombres" text NOT NULL,
	"apellidos" text NOT NULL,
	"fecha_nacimiento" date,
	"nacionalidad" text NOT NULL,
	"sexo" "sexo" NOT NULL,
	"telefono" text NOT NULL,
	"correo" text,
	"procedencia" text,
	"frecuencia_visitas" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "huespedes_nombres_ck" CHECK (length(trim("huespedes"."nombres")) > 0)
);
--> statement-breakpoint
CREATE TABLE "pagos" (
	"id" text PRIMARY KEY NOT NULL,
	"reserva_id" text NOT NULL,
	"fecha" date NOT NULL,
	"monto" numeric(12, 2) NOT NULL,
	"modalidad_pago" "modalidad_pago" NOT NULL,
	"num_operacion" text,
	"entidad_bancaria" text,
	"fecha_acreditacion" date,
	"responsable" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pagos_monto_ck" CHECK ("pagos"."monto" > 0),
	CONSTRAINT "pagos_transferencia_ck" CHECK ("pagos"."modalidad_pago" <> 'TRANSFERENCIA' or ("pagos"."num_operacion" is not null and "pagos"."entidad_bancaria" is not null and "pagos"."fecha_acreditacion" is not null))
);
--> statement-breakpoint
CREATE TABLE "reservas" (
	"id" text PRIMARY KEY NOT NULL,
	"huesped_id" text NOT NULL,
	"habitacion_id" text NOT NULL,
	"fecha_ingreso" date NOT NULL,
	"fecha_salida" date NOT NULL,
	"num_noches" integer NOT NULL,
	"tarifa_noche" numeric(10, 2) NOT NULL,
	"importe_total" numeric(12, 2) NOT NULL,
	"estado" "estado_reserva" DEFAULT 'PENDIENTE' NOT NULL,
	"origen" "origen_reserva" DEFAULT 'DIRECTO' NOT NULL,
	"comision" numeric(10, 2) DEFAULT '0' NOT NULL,
	"fecha_cancelacion" timestamp,
	"creado_por" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "reservas_fechas_ck" CHECK ("reservas"."fecha_salida" > "reservas"."fecha_ingreso"),
	CONSTRAINT "reservas_importe_ck" CHECK ("reservas"."importe_total" = "reservas"."num_noches" * "reservas"."tarifa_noche")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bitacora" ADD CONSTRAINT "bitacora_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_reserva_id_reservas_id_fk" FOREIGN KEY ("reserva_id") REFERENCES "public"."reservas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_registrado_por_user_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estadisticas_historicas" ADD CONSTRAINT "estadisticas_historicas_generado_por_user_id_fk" FOREIGN KEY ("generado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial" ADD CONSTRAINT "historial_huesped_id_huespedes_id_fk" FOREIGN KEY ("huesped_id") REFERENCES "public"."huespedes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial" ADD CONSTRAINT "historial_reserva_id_reservas_id_fk" FOREIGN KEY ("reserva_id") REFERENCES "public"."reservas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_reserva_id_reservas_id_fk" FOREIGN KEY ("reserva_id") REFERENCES "public"."reservas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_huesped_id_huespedes_id_fk" FOREIGN KEY ("huesped_id") REFERENCES "public"."huespedes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_habitacion_id_habitaciones_id_fk" FOREIGN KEY ("habitacion_id") REFERENCES "public"."habitaciones"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_creado_por_user_id_fk" FOREIGN KEY ("creado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "bitacora_fecha_idx" ON "bitacora" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "habitaciones_estado_idx" ON "habitaciones" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "historial_huesped_idx" ON "historial" USING btree ("huesped_id","fecha_ingreso");--> statement-breakpoint
CREATE UNIQUE INDEX "huespedes_documento_uq" ON "huespedes" USING btree ("tipo_documento","num_documento");--> statement-breakpoint
CREATE INDEX "huespedes_apellidos_idx" ON "huespedes" USING btree ("apellidos");--> statement-breakpoint
CREATE INDEX "pagos_reserva_idx" ON "pagos" USING btree ("reserva_id");--> statement-breakpoint
CREATE INDEX "pagos_fecha_idx" ON "pagos" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX "reservas_huesped_idx" ON "reservas" USING btree ("huesped_id","fecha_ingreso");--> statement-breakpoint
CREATE INDEX "reservas_habitacion_idx" ON "reservas" USING btree ("habitacion_id","estado");--> statement-breakpoint
CREATE INDEX "reservas_estado_idx" ON "reservas" USING btree ("estado");