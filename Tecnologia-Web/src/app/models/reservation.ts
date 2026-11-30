import { ReservationStatus } from './reservation-status';

/** Datos utilizados en la creación y administración de una reserva. */
export interface Reservation {
  id: string;
  spaceId: number;
  spaceName: string;
  date: string;
  /** Fecha final, solo necesaria para reservas que cruzan la medianoche. */
  endDate?: string;
  startTime: string;
  endTime: string;
  status: ReservationStatus;
  attendees: number;
  purpose?: string;
  userId: string;
  createdAt: string;
  hourlyRate?: number;
  totalCost?: number;
  adminNote?: string;
  updatedAt?: string;
  cancelledAt?: string;
  /** Folio emitido cuando la municipalidad aprueba la reserva. */
  receipt?: string;
  /** Reporte publicado por la municipalidad sobre esta reserva. */
  report?: string;
  reportedAt?: string;
  /** HU-17: reserva especial (evento de más de 4 horas) que exige justificación. */
  special?: boolean;
  specialReason?: string;
  /** Quién canceló: el ciudadano o la municipalidad (p. ej. al deshabilitar el espacio). */
  cancelledBy?: 'citizen' | 'municipality';
}

export const TIME_SLOTS: string[] = [
  '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00',
  '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00'
];
