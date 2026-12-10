# Luxor PMS · das-pre

Sistema de Control Interno (PMS) de un hotel pequeño en Arequipa, construido para el curso
**Diseño y Arquitectura de Software (UNSA 2026-B)** a partir de la documentación de requisitos y de
arquitectura del proyecto (catálogo de requisitos, 28 especificaciones, vistas lógica/procesos/física).
Incluye un **asistente de IA** (CopilotKit) que consulta el sistema y registra operaciones con aprobación
humana, servido por **ccapi** desde un servidor Oracle.

Base: [`hackaton-starter`](https://github.com/S-kkipie/hackaton-starter) (Next 16 · Elysia · Better Auth · Drizzle/Postgres · Eden + TanStack Query · shadcn/ui · Tailwind v4 · Vitest · Biome).

## Qué hace

| Módulo (arquitectura) | Funciones | Referencias |
|---|---|---|
| Autenticación y control de acceso | Inicio de sesión, sesiones, baja lógica de cuentas, roles | RNF-0002 |
| Usuarios y roles | Crear usuario, asignar rol, activar/desactivar, bitácora de auditoría | WIR_0012 |
| Huéspedes | Registro (DNI 8 dígitos, teléfono 9, etc.), búsqueda, edición (documento inmutable), baja bloqueada con reservas/historial, categoría Frecuente/Ocasional | ESP-0017..0020 |
| Habitaciones | Alta/edición/baja, estados Disponible·Reservada·Ocupada·Mantenimiento, panel de disponibilidad, tarifas | ESP-0005..0008 |
| Reservas | Disponibilidad por fechas, crear/editar/confirmar/cancelar, origen directo/Booking/Airbnb con comisión manual, **sin doble reserva** | ESP-0001..0004 |
| Check-in / Check-out | Ingreso desde Confirmada, salida con pago total, estadía al historial, +1 visita | WIR_0016/0017, ESP-0024 |
| Pagos | Efectivo o transferencia (N° operación, entidad, fecha de acreditación), sin tarjeta ni pasarela; edición con auditoría; baja solo en reservas Pendiente/Cancelada | ESP-0025..0028 |
| Historial | Estadías concluidas, inmutables; baja solo vencida la retención (3 años) | ESP-0021..0023 |
| Reportes y estadísticas | Reporte financiero (ingresos, saldos, transacciones), exportación CSV, KPIs mensuales con comparativa, registro histórico, panel en tiempo real | ESP-0009..0016, WIR_0002 |
| Asistente de IA | Chat lateral con herramientas de consulta y acciones con aprobación | ver abajo |

Roles: **Administrador** (ACT-0002) y **Gerente** (ACT-0001). El Gerente hereda todo, salvo eliminar
reportes financieros (`ERR_0005`, ILA-0024). Las pantallas y mensajes siguen la línea base aprobada;
el detalle y las contradicciones resueltas están en [`docs/TRAZABILIDAD.md`](docs/TRAZABILIDAD.md).

## Arquitectura

Monolito modular en capas, una sola base de datos (decisión AT-ARQ-0002), con el patrón del starter:

```
src/core/<dominio>/
  domain/    esquemas zod (única fuente de tipos)
  server/    repository (Drizzle) → service (reglas de negocio, devuelve Result) → router (Elysia)
  client/    hooks Eden/TanStack Query + UI shadcn
src/server/  router raíz /api/v1, auth (Better Auth + admin plugin), respuestas y errores tipados
src/app/     rutas Next (App Router): (app)/<módulo> + /api/copilotkit
```

- **Una respuesta, un sobre:** `{response, code, status}`; los errores de negocio llevan además `reason`
  (`ERR_0002`, `ERR_0008`…) con el texto exacto de la especificación en `src/core/common/mensajes.ts`.
- **Concurrencia (RV_007, RNF-0005):** crear/editar reserva corre en una transacción que bloquea la habitación
  (`SELECT … FOR UPDATE`, orden HABITACIONES → RESERVAS → CHECKIN → PAGOS) y re-verifica disponibilidad;
  además la BD tiene una restricción `EXCLUDE USING gist` por rango de fechas como última barrera.
- **Respaldo (RNF-0004):** servicio `backup` en Docker (diario a las 00:00, 14 días) y `scripts/backup.sh`.
- **Disponibilidad (RNF-0001):** `GET /api/v1/health`; la app es sin estado (sesiones en BD) y escala por instancias.
- **API documentada:** OpenAPI (Scalar) en `/api/v1/openapi` en desarrollo.

## Asistente de IA (CopilotKit + ccapi en Oracle)

```
navegador ── CopilotSidebar (v2) ──► /api/copilotkit ──► BuiltInAgent ──► ccapi (Oracle, 127.0.0.1:18787)
                │                         │ valida sesión          │         └─ tu sesión de Claude Code como API Anthropic
                │                         └ herramientas de consulta (servicios del sistema)
                └ acciones de escritura (human-in-the-loop): el modelo propone, la persona aprueba,
                  se ejecutan en el navegador con su sesión y permisos
```

- **Consulta** (servidor): huéspedes, disponibilidad, reservas, estado de habitaciones, resumen del día, pagos,
  reporte financiero y estadísticas.
- **Escritura** (navegador, con tarjeta *Aprobar/Rechazar*): registrar huésped, crear/confirmar/cancelar reserva,
  check-in, check-out y registrar pago. El modelo nunca escribe por su cuenta.
- La llave de ccapi vive solo en el servidor (`CCAPI_API_KEY`, `.env.local`) y se crea por proyecto:
  `ssh oracle83 '~/ccapi/bin/ccapi key add das-pre'`. ccapi escucha solo en loopback del servidor, así que se llega
  por **túnel SSH**: `./scripts/ccapi-tunnel.sh -f`. Sin llave el chat se desactiva y el resto funciona igual.
- Nota de uso: ccapi gasta el plan de Claude Code de su dueño y está pensado para uso **personal**; el chat exige
  sesión iniciada. No lo expongas a terceros.

## Puesta en marcha

Requisitos: Node 24, pnpm, Docker (para Postgres) y, para el chat, el túnel a ccapi.

```bash
pnpm install
cp .env.example .env                       # ajusta DATABASE_URL y BETTER_AUTH_SECRET
docker run -d --name luxor-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=luxor -p 54329:5432 postgres:17-alpine
pnpm db:migrate                            # esquema + restricción de no-solapamiento
pnpm db:seed --demo                        # usuarios (imprime contraseñas una vez), habitaciones y datos de ejemplo
./scripts/ccapi-tunnel.sh -f               # opcional: IA   (+ CCAPI_API_KEY en .env.local)
pnpm dev                                   # http://localhost:3000
```

Producción con Docker: `cp .env.example .env` (define `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`,
`CCAPI_API_KEY`) → `docker compose up -d --build` → `docker compose --profile tools run --rm seed`.

## Calidad

```bash
pnpm check && pnpm typecheck && pnpm test      # lint (Biome), tipos, unitarias
TEST_DATABASE_URL=postgres://… pnpm test       # + integración contra Postgres real
```

La integración cubre el flujo completo (confirmar → pagar → check-in → check-out → historial), el rechazo de
10 reservas simultáneas de la misma habitación (gana exactamente una) y la restricción de la BD.

## Decisiones y límites

- **Stack:** la Vista Física propone Laravel/React; aquí se usa el stack del starter manteniendo la arquitectura
  (capas, 8 módulos + panel, DAO↔repository, 8 tablas + bitácora transversal, despliegue por zonas con respaldo).
- **Check-out con pago total** (regla de la arquitectura); `CHECKOUT_REQUIERE_PAGO_TOTAL=false` permite cuentas por cobrar.
- **Fuera de alcance (a propósito):** pasarelas de pago, API con OTAs, facturación electrónica.
- **Pendiente según las entrevistas de audio** (no están en la línea base aprobada): estado de limpieza visible para
  recepción (housekeeping), cargos del restaurante a la habitación, inventario de cocina. Ver `docs/TRAZABILIDAD.md`.
- Tema **siempre claro** (sin modo oscuro).

## Interfaz y componentes

Solo componentes **gratuitos y compatibles con shadcn**, instalados con su CLI y vendorizados (editables):

| Librería | Componentes usados |
|---|---|
| [uiarc](https://uiarc.dev) | selector de fecha y calendario, select, combobox, pestañas, badge, avatar, paginación, estado vacío, tarjetas de métricas con contador, gráficos (barras, línea, dona), línea de tiempo, paleta de comandos, kbd |
| [beUI](https://beui.dev) | menú desplegable, alertas, línea de tiempo |
| [affectUI](https://affectui.com) | migas de pan, avatar |
| [kobra](https://kobra.systems) | command menu (solo lo gratuito) |
| [watermelon](https://ui.watermelon.sh) | paginación, selector de estado, gráficos base |

No se usó nada de pago (beUI Pro, affectUI Pro, Kobra Pro). `⌘K` / `Ctrl+K` abre la paleta de comandos.
Los tokens de uiarc están alineados con la paleta clara del hotel en `src/app/arc-tokens.css`.
