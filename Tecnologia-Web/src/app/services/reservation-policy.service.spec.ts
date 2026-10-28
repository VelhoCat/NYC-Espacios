import { TestBed } from '@angular/core/testing';

import { ReservationStatus } from '../models/reservation-status';
import { Reservation } from '../models/reservation';
import { MIN_CANCELLATION_HOURS_IN_ADVANCE, ReservationPolicyService } from './reservation-policy.service';

describe('PoliticaReservaService', () => {
  let service: ReservationPolicyService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ReservationPolicyService);
  });

  function reservationAt(hours: number, now: Date): Reservation {
    const start = new Date(now.getTime() + hours * 3_600_000);
    const localDate = new Date(start.getTime() - start.getTimezoneOffset() * 60_000);
    return {
      id: 'prueba',
      spaceId: 1,
      spaceName: 'Espacio de prueba',
      date: localDate.toISOString().slice(0, 10),
      startTime: localDate.toISOString().slice(11, 16),
      endTime: localDate.toISOString().slice(11, 13) + ':59',
      status: ReservationStatus.Pending,
      attendees: 1,
      userId: 'u1',
      createdAt: now.toISOString()
    };
  }

  it('permite cancelar con el mínimo exacto de anticipación', () => {
    const now = new Date('2030-01-10T10:00:00');
    const result = service.evaluateCancellation(
      reservationAt(MIN_CANCELLATION_HOURS_IN_ADVANCE, now),
      now
    );
    expect(result.allowed).toBeTrue();
  });

  it('rechaza una cancelación dentro de las horas mínimas previas al inicio', () => {
    const now = new Date('2030-01-10T10:00:00');
    const result = service.evaluateCancellation(reservationAt(MIN_CANCELLATION_HOURS_IN_ADVANCE - 1, now), now);
    expect(result.allowed).toBeFalse();
  });

  it('rechaza estados cancelados', () => {
    const now = new Date('2030-01-10T10:00:00');
    const reservation = reservationAt(48, now);
    reservation.status = ReservationStatus.Cancelled;
    expect(service.evaluateCancellation(reservation, now).allowed).toBeFalse();
  });
});
