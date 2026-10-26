export enum ReservationStatus {
  Pending = 'Pendiente',
  Confirmed = 'Confirmada',
  Cancelled = 'Cancelada',
  Rejected = 'Rechazada'
}

export const STATUS_CONFIG: Record<ReservationStatus, { label: string; cssClass: string }> = {
  [ReservationStatus.Pending]: { label: 'Pendiente', cssClass: 'estado--pendiente' },
  [ReservationStatus.Confirmed]: { label: 'Confirmada', cssClass: 'estado--confirmada' },
  [ReservationStatus.Cancelled]: { label: 'Cancelada', cssClass: 'estado--cancelada' },
  [ReservationStatus.Rejected]: { label: 'Rechazada', cssClass: 'estado--rechazada' }
};
