import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Observable } from 'rxjs';

import { Space } from '../models/space.model';
import { ReservationStatus } from '../models/reservation-status';
import { ReservationService, NewReservation } from './reservation.service';
import { ReservationPolicyService } from './reservation-policy.service';
import { SpaceService } from './space.service';

const USER = 'usuario-prueba';
/**
 * Fechas de prueba relativas a hoy: el motor solo acepta reservas dentro de los próximos
 * seis meses, así que una fecha fija (p. ej. 2035) hace fallar las pruebas con el tiempo.
 */
function localIsoDate(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
function nextSaturdayAfter(days: number): Date {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  while (date.getDay() !== 6) {
    date.setDate(date.getDate() + 1);
  }
  return date;
}
const SATURDAY = nextSaturdayAfter(30);
const FUTURE_DATE = localIsoDate(SATURDAY);
const FUTURE_MONDAY = localIsoDate(new Date(SATURDAY.getFullYear(), SATURDAY.getMonth(), SATURDAY.getDate() + 2, 12));

/** Solo los datos del espacio que usa la regla de días y horario (HU-14). */
const SPACE = { availableDays: [1, 2, 3, 4, 5], openingTime: '08:00', closingTime: '22:00' } as Space;

describe('CicloReservaService - políticas del motor de reservas', () => {
  let service: ReservationService;

  beforeEach(() => {
    localStorage.removeItem('reservations');
    localStorage.removeItem('reservationsDemoEventsV1');
    // Espacio siempre abierto: así estas pruebas solo miden las reglas del motor.
    // (Aprobar ahora revisa que el espacio exista y siga abierto en ese horario.)
    const alwaysOpen = { getSnapshot: (id: number) => ({
      id, enabled: true, availableDays: [1, 2, 3, 4, 5, 6, 7], openingTime: '00:00', closingTime: '23:00'
    } as Space) };
    TestBed.configureTestingModule({ providers: [{ provide: SpaceService, useValue: alwaysOpen }] });
    service = TestBed.inject(ReservationService);
  });

  afterEach(() => {
    localStorage.removeItem('reservations');
    localStorage.removeItem('reservationsDemoEventsV1');
  });

  function data(startTime: string, endTime: string, date = FUTURE_DATE): NewReservation {
    return {
      spaceId: 900,
      spaceName: 'Espacio de prueba',
      date,
      startTime,
      endTime,
      attendees: 10,
      hourlyRate: 20
    };
  }

  async function create(startTime: string, endTime: string) {
    return firstValueFrom(service.create(data(startTime, endTime), USER));
  }

  function errorOf(observable: Observable<unknown>): Error | undefined {
    let error: Error | undefined;
    observable.subscribe({ error: (e: Error) => error = e });
    return error;
  }

  it('conserva la reserva ocupada y los dos eventos de demostración', async () => {
    const reservations = await firstValueFrom(service.list());
    const confirmedReservations = reservations.filter(reservation => reservation.status === ReservationStatus.Confirmed);

    expect(confirmedReservations.length).toBe(3);
    expect(confirmedReservations.some(reservation => reservation.id === 'res-demo-ocupada')).toBeTrue();
    expect(confirmedReservations.some(reservation =>
      reservation.id === 'res-demo-003' && reservation.purpose === 'Feria cultural comunitaria'
    )).toBeTrue();
  });

  it('agrega el nuevo evento a las reservas de demostración ya guardadas', async () => {
    const previousReservations = await firstValueFrom(service.list());
    localStorage.setItem(
      'reservations',
      JSON.stringify(previousReservations.filter(reservation => reservation.id !== 'res-demo-003'))
    );
    localStorage.removeItem('reservationsDemoEventsV1');

    const updatedService = new ReservationService(TestBed.inject(ReservationPolicyService));
    const updatedReservations = await firstValueFrom(updatedService.list());

    expect(updatedReservations.some(reservation => reservation.id === 'res-demo-003')).toBeTrue();
  });

  it('rechaza una reserva de más de cuatro horas', () => {
    const error = errorOf(service.create(data('09:00', '14:00'), USER));
    expect(error?.message).toContain('máximo 4 horas');
  });

  it('rechaza reservas con menos de 24 horas de anticipación', () => {
    const start = new Date(Date.now() + 23 * 60 * 60 * 1000);
    const localDate = new Date(start.getTime() - start.getTimezoneOffset() * 60_000)
      .toISOString().slice(0, 10);
    const localTime = String(start.getHours()).padStart(2, '0') + ':00';
    const error = errorOf(service.create(data(localTime, `${String(start.getHours() + 1).padStart(2, '0')}:00`, localDate), USER));
    expect(error?.message).toContain('24 horas');
  });

  it('rechaza un horario ocupado aunque la solicitud se envíe directamente', async () => {
    await firstValueFrom(service.create(data('10:00', '12:00'), 'otro-usuario'));

    const error = errorOf(service.create(data('10:00', '11:00'), USER));
    expect(error?.message).toBe('El espacio ya está reservado en ese horario.');
    expect(service.validateAvailability(900, FUTURE_DATE, '10:00', '11:00', USER))
      .toBe('El espacio ya está reservado en ese horario.');
  });

  it('exige cuatro horas entre reservas propias y permite exactamente cuatro', async () => {
    await create('09:00', '10:00');
    const error = errorOf(service.create(data('13:00', '14:00'), USER));
    expect(error?.message).toContain('separación de al menos 4 horas');

    const allowed = await create('14:00', '15:00');
    expect(allowed.status).toBe(ReservationStatus.Pending);
  });

  it('aplica el máximo de cuatro horas también al modificar', async () => {
    const reservation = await create('09:00', '10:00');
    const error = errorOf(service.modify(reservation.id, USER, {
      date: FUTURE_DATE,
      startTime: '09:00',
      endTime: '14:00'
    }));
    expect(error?.message).toContain('máximo 4 horas');
  });

  it('aplica la separación de cuatro horas también al modificar', async () => {
    await create('09:00', '10:00');
    const second = await create('14:00', '15:00');
    const error = errorOf(service.modify(second.id, USER, {
      date: FUTURE_DATE,
      startTime: '13:00',
      endTime: '14:00'
    }));
    expect(error?.message).toContain('separación de al menos 4 horas');
  });

  it('rechaza reservas en un día en que el espacio no abre', () => {
    // FECHA_FUTURA es sábado.
    const error = errorOf(service.create(data('10:00', '11:00'), USER, SPACE));
    expect(error?.message).toContain('no recibe reservas ese día');
  });

  it('rechaza reservas fuera del horario del espacio', () => {
    // closingTime es el último inicio permitido: antes de abrir o después de las 22:00 no hay bloques
    const beforeOpening = errorOf(service.create(data('07:00', '08:00', FUTURE_MONDAY), USER, SPACE));
    const afterLastStart = errorOf(service.create(data('22:30', '23:00', FUTURE_MONDAY), USER, SPACE));
    expect(beforeOpening?.message).toContain('fuera de los bloques reservables');
    expect(afterLastStart?.message).toContain('fuera de los bloques reservables');
  });

  it('acepta reservas dentro del día y horario del espacio', async () => {
    const reservation = await firstValueFrom(service.create(data('10:00', '11:00', FUTURE_MONDAY), USER, SPACE));
    expect(reservation.status).toBe(ReservationStatus.Pending);
  });

  it('genera comprobante al aprobar y permite publicar un reporte cuando termina la reserva', async () => {
    const reservation = await create('09:00', '10:00');
    const confirmed = await firstValueFrom(service.approve(reservation.id));
    expect(confirmed.status).toBe(ReservationStatus.Confirmed);
    expect(confirmed.receipt).toMatch(/^NYC-\d{4}-\d{4}$/);

    // Antes de que termine el horario, el reporte todavía no se puede publicar.
    const errorBefore = errorOf(service.publishReport(reservation.id, 'Actividad revisada.'));
    expect(errorBefore?.message).toContain('cuando termine el horario');

    // Una hora después del término, el reporte sí se publica.
    jasmine.clock().install();
    try {
      jasmine.clock().mockDate(new Date(`${FUTURE_DATE}T11:00:00`));
      const publication = firstValueFrom(service.publishReport(reservation.id, 'Actividad revisada.'));
      jasmine.clock().tick(200);
      const reported = await publication;
      expect(reported.report).toBe('Actividad revisada.');
      expect(reported.reportedAt).toBeTruthy();
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
