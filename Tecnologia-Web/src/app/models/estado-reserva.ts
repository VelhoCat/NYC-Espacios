export enum EstadoReserva {
  Pendiente = 'Pendiente',
  Confirmada = 'Confirmada',
  Cancelada = 'Cancelada',
  Rechazada = 'Rechazada'
}

export const CONFIG_ESTADO: Record<EstadoReserva, { etiqueta: string; clase: string }> = {
  [EstadoReserva.Pendiente]: { etiqueta: 'Pendiente', clase: 'estado--pendiente' },
  [EstadoReserva.Confirmada]: { etiqueta: 'Confirmada', clase: 'estado--confirmada' },
  [EstadoReserva.Cancelada]: { etiqueta: 'Cancelada', clase: 'estado--cancelada' },
  [EstadoReserva.Rechazada]: { etiqueta: 'Rechazada', clase: 'estado--rechazada' }
};
