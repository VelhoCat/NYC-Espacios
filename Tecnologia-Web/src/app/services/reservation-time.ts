import { Reservation } from '../models/reservation';
import { ReservationStatus } from '../models/reservation-status';

/**
 * Utilidades de tiempo de una reserva. Antes estaban copiadas en cuatro componentes
 * (admin, reportes, detalle y mis reservas); ahora hay una sola versión.
 */

export function reservationStart(reservation: Reservation): Date {
  return new Date(`${reservation.date}T${reservation.startTime}:00`);
}

/** Considera `endDate` para las reservas que terminan después de medianoche. */
export function reservationEnd(reservation: Reservation): Date {
  return new Date(`${reservation.endDate ?? reservation.date}T${reservation.endTime}:00`);
}

/** Duración en horas (0 si las fechas no son válidas). */
export function reservationHours(reservation: Reservation): number {
  const ms = reservationEnd(reservation).getTime() - reservationStart(reservation).getTime();
  return Number.isNaN(ms) ? 0 : Math.max(0, ms / 3_600_000);
}

/** Una reserva confirmada se muestra "En uso" mientras transcurre su horario. */
export function displayStatus(reservation: Reservation, now = new Date()): ReservationStatus {
  if (reservation.status !== ReservationStatus.Confirmed) {
    return reservation.status;
  }
  const start = reservationStart(reservation).getTime();
  const end = reservationEnd(reservation).getTime();
  return !Number.isNaN(start) && !Number.isNaN(end) && now.getTime() >= start && now.getTime() < end
    ? ReservationStatus.InUse
    : ReservationStatus.Confirmed;
}
