/**
 * Catálogo de mensajes de negocio del SCI Hotel Luxor (OKM_/AVI_/ERR_ de las
 * ILA/ESP). El servidor solo envía el código en `reason`; el texto vive aquí.
 */
export const MENSAJES = {
    // Reservas
    ERR_0002:
        "La habitación ya no está disponible para las fechas seleccionadas. Elija otra habitación o cambie las fechas.",
    AVI_0003: "La fecha de salida debe ser posterior a la fecha de ingreso.",
    RES_YA_CANCELADA: "Esta reserva ya se encuentra cancelada.",
    RES_NO_CANCELABLE: "Esta reserva no puede cancelarse en su estado actual.",
    RES_NO_EDITABLE: "Solo se pueden editar reservas Pendientes o Confirmadas.",
    RES_ESTADO_INVALIDO:
        "La reserva no está en un estado válido para esta operación.",
    HAB_NO_RESERVABLE:
        "La habitación está en mantenimiento y no puede reservarse.",
    // Check-in / check-out
    CHK_NO_CONFIRMADA:
        "Solo se puede hacer check-in de una reserva Confirmada.",
    CHK_HAB_NO_LISTA: "La habitación no está lista para el ingreso.",
    CHK_FUERA_DE_FECHA: "La fecha de ingreso de la reserva aún no llega.",
    CHK_SIN_CHECKIN: "La reserva no tiene check-in registrado.",
    CHK_YA_SALIO: "El check-out de esta reserva ya fue registrado.",
    CHK_SALDO_PENDIENTE:
        "No se puede hacer check-out: la reserva tiene saldo pendiente. Registre el pago primero.",
    // Habitaciones
    ERR_0004:
        "No se puede eliminar la habitación: tiene reservas activas o un check-in en curso.",
    HAB_DUPLICADA:
        "Ya existe una habitación con ese N° registrada en el sistema.",
    HAB_MANT_CON_RESERVAS:
        "La habitación tiene reservas activas; cancélelas o reasígnelas antes de pasarla a Mantenimiento.",
    HAB_OCUPADA:
        "La habitación está ocupada y su estado no puede cambiarse manualmente.",
    // Huéspedes e historial
    ERR_0006:
        "Ya existe un huésped registrado con este tipo y número de documento.",
    HUE_CON_RESERVAS:
        "No se puede eliminar el huésped: tiene reservas o historial de estadías.",
    ERR_0007:
        "No se permite eliminar: el registro compromete la integridad referencial con el huésped.",
    AVI_0008: "El historial de estadías concluidas no puede editarse.",
    // Pagos
    AVI_0009:
        "Para una transferencia ingrese N° de operación, entidad bancaria y fecha de acreditación.",
    ERR_0008:
        "La eliminación del pago está restringida: la reserva asociada no se encuentra pendiente ni cancelada.",
    PAG_EXCEDE_SALDO: "El monto excede el saldo pendiente de la reserva.",
    PAG_RESERVA_CANCELADA:
        "No se pueden registrar pagos en una reserva cancelada.",
    // Reportes / estadísticas
    ERR_0005: "Eliminación no autorizada.",
    REP_RANGO_INVALIDO:
        "La fecha Hasta debe ser mayor o igual que la fecha Desde.",
    // Usuarios
    USR_AUTOBAJA: "No puede desactivar ni cambiar el rol de su propia cuenta.",
    USR_ULTIMO_ADMIN:
        "Debe quedar al menos un usuario activo con rol Administrador.",
    // IA
    IA_NO_DISPONIBLE: "El asistente de IA no está disponible en este momento.",
} as const;

export type MensajeCodigo = keyof typeof MENSAJES;

export const isMensajeCodigo = (v: unknown): v is MensajeCodigo =>
    typeof v === "string" && Object.hasOwn(MENSAJES, v);
