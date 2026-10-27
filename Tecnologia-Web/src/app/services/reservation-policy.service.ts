import { Injectable } from '@angular/core';

import { ReservationStatus } from '../models/reservation-status';
import { Reservation } from '../models/reservation';

export interface PolicyResult {
  allowed: boolean;
  reason?: string;
}

export const MIN_HOURS_IN_ADVANCE = 24;
export const MIN_CANCELLATION_HOURS_IN_ADVANCE = 2;
export const MAX_BOOKING_MONTHS_AHEAD = 6;

/** Último día reservable, sumando meses calendario y ajustando los fines de mes. */
export function maximumBookingDate(now = new Date()): Date {
  const targetMonth = new Date(now.getFullYear(), now.getMonth() + MAX_BOOKING_MONTHS_AHEAD, 1);
  const lastDay = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();
  targetMonth.setDate(Math.min(now.getDate(), lastDay));
  targetMonth.setHours(12, 0, 0, 0);
  return targetMonth;
}

export function maximumBookingDateIso(now = new Date()): string {
  const date = maximumBookingDate(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Comprueba una fecha calendario entre hoy y seis meses desde hoy, inclusive. */
export function isWithinBookingHorizon(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const selected = new Date(`${value}T12:00:00`);
  if (Number.isNaN(selected.getTime()) || selected.toISOString().slice(0, 10) !== value) {
    return false;
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return selected >= today && selected <= maximumBookingDate(now);
}

@Injectable({ providedIn: 'root' })
export class ReservationPolicyService {

  evaluateCancellation(reservation: Reservation, now = new Date()): PolicyResult {
    if (!this.hasCancellableStatus(reservation)) {
      return { allowed: false, reason: 'El estado actual de la reserva no permite cancelarla.' };
    }
    const start = this.reservationStart(reservation);
    if (!start) { return { allowed: false, reason: 'La fecha u hora de la reserva no es válida.' }; }
    const hoursLeft = (start.getTime() - now.getTime()) / 3_600_000;
    if (hoursLeft <= 0) {
      return { allowed: false, reason: 'No se puede cancelar una reserva que ya comenzó.' };
    }
    if (hoursLeft < MIN_CANCELLATION_HOURS_IN_ADVANCE) {
      return {
        allowed: false,
        reason: `No se puede cancelar dentro de las ${MIN_CANCELLATION_HOURS_IN_ADVANCE} horas previas al inicio.`
      };
    }
    return { allowed: true };
  }

  evaluateModification(reservation: Reservation, now = new Date()): PolicyResult {
    if (reservation.status !== ReservationStatus.Pending) {
      return { allowed: false, reason: 'Las reservas confirmadas no se pueden modificar.' };
    }
    return this.evaluateGeneralRules(reservation, now);
  }

  private evaluateGeneralRules(reservation: Reservation, now: Date): PolicyResult {
    const start = this.reservationStart(reservation);
    if (!start) {
      return { allowed: false, reason: 'La fecha u hora de la reserva no es válida.' };
    }

    const hoursLeft = (start.getTime() - now.getTime()) / 3_600_000;
    if (hoursLeft <= 0) {
      return {
        allowed: false,
        reason: 'No se puede modificar o cancelar una reserva que ya comenzó.'
      };
    }

    if (hoursLeft < MIN_HOURS_IN_ADVANCE) {
      return {
        allowed: false,
        reason: `Se requieren al menos ${MIN_HOURS_IN_ADVANCE} horas de anticipación.`
      };
    }

    return { allowed: true };
  }

  private hasCancellableStatus(reservation: Reservation): boolean {
    return reservation.status === ReservationStatus.Pending ||
      reservation.status === ReservationStatus.Confirmed;
  }

  private reservationStart(reservation: Reservation): Date | null {
    const start = new Date(`${reservation.date}T${reservation.startTime}:00`);
    return Number.isNaN(start.getTime()) ? null : start;
  }
}
