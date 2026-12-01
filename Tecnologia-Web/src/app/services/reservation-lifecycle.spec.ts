import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Observable } from 'rxjs';

import { Space } from '../models/space.model';
import { Reservation } from '../models/reservation';
import { ReservationStatus } from '../models/reservation-status';
import { User } from '../models/user';
import { CitizenReportService } from './citizen-report.service';
import { NotificationService } from './notification.service';
import { NewReservation, ReservationService } from './reservation.service';
import { SpaceService } from './space.service';
import { displayStatus, reservationHours } from './reservation-time';

const USER = 'u-prueba';
const KEYS = ['reservations', 'reservationsDemoEventsV1', 'demoReservationSeeded', 'notifications', 'citizenReports'];

/** Lunes al menos 30 días en el futuro (dentro del horizonte de 6 meses). */
function futureMonday(): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + 30);
  while (date.getDay() !== 1) { date.setDate(date.getDate() + 1); }
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
const MONDAY = futureMonday();

describe('Ciclo de vida de reservas (historial, especiales, cambios de espacio, avisos)', () => {
  let service: ReservationService;
  let notifications: NotificationService;
  let spaces: Map<number, Space>;

  const openSpace = (id: number, changes: Partial<Space> = {}): Space => ({
    id, enabled: true, availableDays: [1, 2, 3, 4, 5], openingTime: '08:00', closingTime: '21:00',
    ...changes
  } as Space);

  beforeEach(() => {
    KEYS.forEach(key => localStorage.removeItem(key));
    spaces = new Map([[50, openSpace(50)]]);
    const fakeSpaces = { getSnapshot: (id: number) => spaces.get(id) };
    TestBed.configureTestingModule({ providers: [{ provide: SpaceService, useValue: fakeSpaces }] });
    service = TestBed.inject(ReservationService);
    notifications = TestBed.inject(NotificationService);
  });

  afterEach(() => KEYS.forEach(key => localStorage.removeItem(key)));

  function data(startTime: string, endTime: string, extra: Partial<NewReservation> = {}): NewReservation {
    return {
      spaceId: 50, spaceName: 'Espacio 50', date: MONDAY, startTime, endTime,
      attendees: 10, hourlyRate: 10, ...extra
    };
  }

  function errorOf(observable: Observable<unknown>): Error | undefined {
    let error: Error | undefined;
    observable.subscribe({ error: (e: Error) => error = e });
    return error;
  }

  function avisosDe(userId: string): string[] {
    let titles: string[] = [];
    notifications.listFor(userId).subscribe(list => titles = list.map(n => n.title)).unsubscribe();
    return titles;
  }

  // ───── HU-23: historial ─────

  it('historial: una reserva confirmada que terminó se puede quitar; una futura no', async () => {
    const reservation = await firstValueFrom(service.create(data('10:00', '11:00'), USER, spaces.get(50)));
    await firstValueFrom(service.approve(reservation.id));

    const notYet = errorOf(service.removeFromHistory(reservation.id, USER));
    expect(notYet?.message).toContain('ya terminó');

    jasmine.clock().install();
    try {
      jasmine.clock().mockDate(new Date(`${MONDAY}T12:00:00`));
      expect(service.hasEnded({ ...reservation }, new Date())).toBeTrue();
      const removal = firstValueFrom(service.removeFromHistory(reservation.id, USER));
      jasmine.clock().tick(200);
      expect((await removal).id).toBe(reservation.id);
    } finally {
      jasmine.clock().uninstall();
    }
    const left = await firstValueFrom(service.listByUser(USER));
    expect(left.some(r => r.id === reservation.id)).toBeFalse();
  });

  it('historial: se borra solo 3 días después de terminar, pero nunca otra persona la puede borrar', async () => {
    const reservation = await firstValueFrom(service.create(data('10:00', '11:00'), USER, spaces.get(50)));
    await firstValueFrom(service.approve(reservation.id));
    expect(errorOf(service.removeFromHistory(reservation.id, 'otro-usuario'))?.message).toContain('sin autorización');

    jasmine.clock().install();
    try {
      jasmine.clock().mockDate(new Date(new Date(`${MONDAY}T11:00:00`).getTime() + 3 * 86_400_000 + 60_000));
      const list = await firstValueFrom(service.list());   // list() purga lo vencido
      expect(list.some(r => r.id === reservation.id)).toBeFalse();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('una solicitud pendiente cuyo horario empezó sin respuesta queda como Ignorada y avisa', async () => {
    const reservation = await firstValueFrom(service.create(data('10:00', '11:00'), USER, spaces.get(50)));
    const expired = service.expireUnansweredRequests(new Date(`${MONDAY}T10:30:00`));
    expect(expired).toBeGreaterThanOrEqual(1);   // también vence la solicitud de demostración
    const updated = (await firstValueFrom(service.list())).find(r => r.id === reservation.id);
    expect(updated?.status).toBe(ReservationStatus.Ignored);
    expect(updated?.adminNote).toContain('no respondió');
    expect(avisosDe(USER)).toContain('Tu solicitud venció sin respuesta');
  });

  // ───── HU-17 / HU-18: reserva especial ─────

  it('una reserva normal no puede durar 6 horas; una especial con justificación sí', async () => {
    const normal = errorOf(service.create(data('09:00', '15:00'), USER, spaces.get(50)));
    expect(normal?.message).toContain('reserva especial');

    const sinMotivo = errorOf(service.create(data('09:00', '15:00', { special: true, specialReason: 'corto' }), USER, spaces.get(50)));
    expect(sinMotivo?.message).toContain('justificación');

    const special = await firstValueFrom(service.create(data('09:00', '15:00', {
      special: true, specialReason: 'Feria vecinal con 20 puestos y escenario para la junta de vecinos'
    }), USER, spaces.get(50)));
    expect(special.special).toBeTrue();
    expect(special.status).toBe(ReservationStatus.Pending);
    expect(avisosDe('admin')).toContain('Nueva solicitud de reserva especial');
  });

  it('rechazar exige un motivo y el ciudadano recibe el aviso', async () => {
    const reservation = await firstValueFrom(service.create(data('10:00', '11:00'), USER, spaces.get(50)));
    expect(errorOf(service.reject(reservation.id, '  '))?.message).toContain('motivo');
    const rejected = await firstValueFrom(service.reject(reservation.id, 'El espacio está en mantención'));
    expect(rejected.adminNote).toBe('El espacio está en mantención');
    expect(avisosDe(USER)).toContain('Tu reserva fue rechazada');
  });

  // ───── Cambios del espacio (caso de Sergio) ─────

  it('si el espacio deja de abrir ese día, no se puede aprobar y la reserva confirmada se cancela con aviso', async () => {
    const pending = await firstValueFrom(service.create(data('10:00', '11:00'), USER, spaces.get(50)));
    const confirmed = await firstValueFrom(service.create(data('16:00', '17:00'), 'u-otro', spaces.get(50)));
    await firstValueFrom(service.approve(confirmed.id));

    // Administración quita el lunes de los días disponibles
    const edited = openSpace(50, { availableDays: [2, 3, 4, 5] });
    spaces.set(50, edited);

    expect(service.approvalProblem(pending)).toContain('cambió sus días u horarios');
    expect(errorOf(service.approve(pending.id))?.message).toContain('cambió sus días u horarios');

    const affected = service.handleSpaceChange(50, 'updated', edited);
    expect(affected.map(r => r.id).sort()).toEqual([pending.id, confirmed.id].sort());
    expect(affected.every(r => r.status === ReservationStatus.Cancelled && r.cancelledBy === 'municipality')).toBeTrue();
    expect(avisosDe('u-otro')).toContain('Tu reserva fue cancelada por la municipalidad');
  });

  it('deshabilitar respeta la reserva que está en uso pero le avisa al ciudadano', async () => {
    const reservation = await firstValueFrom(service.create(data('10:00', '12:00'), USER, spaces.get(50)));
    await firstValueFrom(service.approve(reservation.id));

    const duringUse = new Date(`${MONDAY}T11:00:00`);
    const affected = service.handleSpaceChange(50, 'disabled', undefined, duringUse);
    expect(affected.length).toBe(0);
    const stillThere = (await firstValueFrom(service.list())).find(r => r.id === reservation.id) as Reservation;
    expect(displayStatus(stillThere, duringUse)).toBe(ReservationStatus.InUse);
    expect(avisosDe(USER)).toContain('Cambio en un espacio que estás usando');
  });

  it('cuenta bien las horas de una reserva que termina a medianoche', () => {
    const lateNight = { date: '2026-11-10', endDate: '2026-11-11', startTime: '23:00', endTime: '00:00' } as Reservation;
    expect(reservationHours(lateNight)).toBe(1);
  });
});

describe('Mis reportes: eliminar y ocultar automáticamente', () => {
  const user = { id: 'u-rep', name: 'Ana', email: 'ana@gmail.com', password: 'x', role: 'Ciudadano' } as User;
  let reports: CitizenReportService;

  beforeEach(() => {
    localStorage.removeItem('citizenReports');
    localStorage.removeItem('notifications');
    TestBed.configureTestingModule({});
    reports = TestBed.inject(CitizenReportService);
  });

  afterEach(() => {
    localStorage.removeItem('citizenReports');
    localStorage.removeItem('notifications');
  });

  function reservationInUse(id: string): Reservation {
    const start = new Date(Date.now() - 30 * 60_000);
    const end = new Date(Date.now() + 30 * 60_000);
    const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString();
    return {
      id, spaceId: 1, spaceName: 'Plaza', userId: user.id, attendees: 5, createdAt: '',
      status: ReservationStatus.Confirmed,
      date: iso(start).slice(0, 10), endDate: iso(end).slice(0, 10),
      startTime: iso(start).slice(11, 16), endTime: iso(end).slice(11, 16)
    };
  }

  function visibles(now = new Date()): string[] {
    let ids: string[] = [];
    reports.listForUser(user.id, now).subscribe(list => ids = list.map(r => r.id)).unsubscribe();
    return ids;
  }

  it('retirar un reporte pendiente lo borra; eliminar uno resuelto solo lo oculta al ciudadano', () => {
    const first = reports.create(reservationInUse('r1'), user, 'Ruido', 'Había música muy fuerte en la cancha vecina.');
    const second = reports.create(reservationInUse('r2'), user, 'Luz', 'Una luminaria no funcionaba durante la actividad.');
    reports.resolve(second.id, 'accepted', 'Enviamos a mantención.');

    reports.removeForUser(first.id, user.id);
    reports.removeForUser(second.id, user.id);

    let all: string[] = [];
    reports.list().subscribe(list => all = list.map(r => r.id)).unsubscribe();
    expect(all).toEqual([second.id]);          // administración conserva el resuelto
    expect(visibles()).toEqual([]);             // el ciudadano ya no ve ninguno
  });

  it('los reportes resueltos se ocultan solos después de 30 días', () => {
    const report = reports.create(reservationInUse('r3'), user, 'Basura', 'Quedó basura del evento anterior en el quincho.');
    reports.resolve(report.id, 'rejected', 'Ya estaba limpio al revisar.');
    expect(visibles()).toEqual([report.id]);
    expect(visibles(new Date(Date.now() + 31 * 86_400_000))).toEqual([]);
  });
});
