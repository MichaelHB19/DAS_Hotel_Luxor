# Trazabilidad requisito → implementación

Fuente: documentación del proyecto (catálogo de requisitos, ESP-0001..0028, vistas DAS 2026-B). Prevalece lo más
reciente y aprobado (AT_0013, 26/10/2026) y la «línea base obligatoria» de la auditoría integral.

## Módulos y especificaciones

| ESP | Función | Implementación |
|---|---|---|
| 0001 | Consultar reserva | `reserva/server/service.ts#buscarReservas`, `GET /reservas` |
| 0002 | Registrar reserva | `crearReserva` (transacción + bloqueo + re-verificación RV_007 → `ERR_0002`) |
| 0003 | Editar reserva | `editarReserva` (libera/ocupa habitación, excluye la propia reserva) |
| 0004 | Cancelar reserva | `cancelarReserva` (solo Pendiente/Confirmada; Confirmada pide `confirmado`; `AVI_0002`) |
| 0005–0008 | Habitaciones CRUD | `habitacion/server/service.ts` (`ERR_0004` en baja, mantenimiento con reservas) |
| 0009–0012 | Reporte financiero (generar, consultar, exportar CSV, eliminar) | `reporte/server/service.ts` (`ERR_0005` para Gerente) |
| 0013–0016 | Estadísticas (generar, consultar, parámetros, eliminar históricos) | `consultarEstadisticas`, `generarEstadisticas`, `eliminarRegistroHistorico` |
| 0017–0020 | Huéspedes CRUD | `huesped/server/service.ts` (`ERR_0006`, baja bloqueada) |
| 0021–0024 | Historial (consulta, edición bloqueada, baja con retención, alta automática en check-out) | `historial/server/service.ts`, `estancia-service.ts` |
| 0025–0028 | Pagos (registrar, consultar, editar con auditoría, eliminar) | `pago/server/service.ts` (`AVI_0009`, `ERR_0008`) |

Reservas, check-in y check-out: WIR_0013–0017. Panel de control: WIR_0002. Usuarios y roles: WIR_0012.

## Requisitos no funcionales

| RNF | Implementación |
|---|---|
| 0001 Disponibilidad 24 h | `/api/v1/health`, healthchecks Docker, app sin estado |
| 0002 Seguridad por rol | Better Auth + plugin admin, `authed` en cada ruta, baja lógica, permisos en `server/auth/permissions.ts` |
| 0003 Historial ≤ 2 s | Índices en `historial`, `reservas`, `huespedes`; búsqueda paginada |
| 0004 Respaldo 00:00 | servicio `backup` (docker-compose) y `scripts/backup.sh` |
| 0005 Concurrencia | transacciones + bloqueo por habitación + `EXCLUDE` por rango; réplicas del contenedor `app` |

## Contradicciones de los documentos y cómo se resolvieron

| Tema | Decisión |
|---|---|
| Tipos de habitación (Simple/Suite vs Matrimonial/Familiar de la entrevista) | Se admiten ambos catálogos; tarifas semilla de la entrevista TEN-0005 (60/90/120/140–150) |
| Pagos: 4 medios (V1) vs efectivo/transferencia (V2) | Efectivo y transferencia (decisión expresa del propietario). Yape y similares = transferencia con N° de operación |
| `TAB_PAGOS` → check-in o reserva | Reserva (Vista Lógica V01.01, más reciente) |
| Reportes: tabla propia vs calculados | Calculados (línea base: sin `TAB_REPORTES_FINANCIEROS`); «eliminar reporte» queda auditado |
| `TAB_AUDITORIA` (ESP-0027) vs 8 tablas oficiales | `bitacora` como tabla transversal de auditoría, fuera de las 8 de negocio |
| Check-out: exigir pago (arquitectura) vs cuentas por cobrar (entrevista) | Exige pago por defecto; configurable |
| Recepcionista | No es actor vigente; solo Gerente y Administrador |
| Códigos MSG/CAM/BUT repetidos entre ESP | Se usan los códigos de negocio (`ERR_`/`AVI_`/`OKM_`) por significado, no por ESP |

## Hallazgos de las entrevistas de audio (diciembre) aún no implementados

Quedan documentados como propuesta porque no forman parte de la línea base aprobada:

- **Housekeeping:** recepción no ve en pantalla si la habitación está lista (se pregunta por celular, teléfono o cámaras).
  Propuesta: estado de limpieza por habitación (Sucia/En limpieza/Lista) actualizado por housekeeping y visible en check-in.
- **Restaurante:** cargo a habitación con número, nombre y firma; hoy el auditor lo pasa por la noche al sistema de reservas.
- **Cocina:** pedidos por ticket impreso, sin inventario ni recetas formales.
- Datos faltantes: carta y precios del restaurante, número real de habitaciones, minibar.
