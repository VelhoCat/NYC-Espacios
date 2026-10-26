import { Injectable } from '@angular/core';

import { ReservationStatus } from '../models/reservation-status';
import { Reservation } from '../models/reservation';

export interface PolicyResult {
  allowed: boolean;
  reason?: string;
}

export const MIN_HOURS_IN_ADVANCE = 24;

@Injectable({ providedIn: 'root' })
export class ReservationPolicyService {

  evaluateCancellation(reservation: Reservation, now = new Date()): PolicyResult {
    return this.evaluateGeneralRules(reservation, now);
  }

  evaluateModification(reservation: Reservation, now = new Date()): PolicyResult {
    return this.evaluateGeneralRules(reservation, now);
  }

  private evaluateGeneralRules(reservation: Reservation, now: Date): PolicyResult {
    const isActiveStatus =
      reservation.status === ReservationStatus.Pending ||
      reservation.status === ReservationStatus.Confirmed;

    if (!isActiveStatus) {
      return {
        allowed: false,
        reason: 'El estado actual de la reserva no permite realizar esta acción.'
      };
    }

    const start = new Date(`${reservation.date}T${reservation.startTime}:00`);
    if (Number.isNaN(start.getTime())) {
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
}
