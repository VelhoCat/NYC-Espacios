import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject, Observable, delay, map, of, throwError } from 'rxjs';

import { Space } from '../models/space.model';
import { ReservationStatus } from '../models/reservation-status';
import { UpdateReservationDto } from '../models/update-reservation-dto';
import { Reservation } from '../models/reservation';
import { ReservationPolicyService, isWithinBookingHorizon } from './reservation-policy.service';
import { SpaceService } from './space.service';

const RESERVATIONS_KEY = 'reservations';
const DEMO_EVENTS_UPDATED_KEY = 'reservationsDemoEventsV1';
export const DEMO_USER_ID = 'u1';

export interface NewReservation {
  spaceId: number;
  spaceName: string;
  date: string;
  startTime: string;
  endTime: string;
  attendees: number;
  purpose?: string;
  hourlyRate: number;
}

/** HU-07 a HU-10: operaciones posteriores a la creación de una reserva. */
@Injectable({ providedIn: 'root' })
export class ReservationService {

  private readonly reservations$ = new BehaviorSubject<Reservation[]>([]);

  constructor(
    private policy: ReservationPolicyService,
    @Optional() private spaceService?: SpaceService
  ) {
    const now = new Date();
    let saved = localStorage.getItem(RESERVATIONS_KEY) === null
      ? this.createDemoData()
      : this.read();
    if (!saved.some(reservation => reservation.id === 'res-demo-ocupada') &&
        localStorage.getItem('demoReservationSeeded') !== '1') {
      saved = [this.createBusyDemoReservation(), ...saved];
    }
    saved = this.ensureReportDemoReservation(saved, now);
    localStorage.setItem('demoReservationSeeded', '1');

    if (localStorage.getItem(DEMO_EVENTS_UPDATED_KEY) !== 'true' &&
        saved.some(reservation => reservation.id === 'res-demo-002') &&
        !saved.some(reservation => reservation.id === 'res-demo-003')) {
      saved = [...saved, this.createExtraDemoReservation()];
    }
    localStorage.setItem(DEMO_EVENTS_UPDATED_KEY, 'true');
    this.save(this.notExpired(saved));
    window.setInterval(() => this.purgeExpired(), 60_000);
  }

  list(): Observable<Reservation[]> {
    this.purgeExpired();
    return this.reservations$.asObservable();
  }

  listByUser(userId: string): Observable<Reservation[]> {
    return this.list().pipe(
      map(reservations => reservations.filter(reservation => reservation.userId === userId))
    );
  }

  getOwn(id: string, userId: string): Observable<Reservation | undefined> {
    return this.list().pipe(
      map(reservations => reservations.find(reservation =>
        reservation.id === id && reservation.userId === userId
      ))
    );
  }

  create(data: NewReservation, userId = DEMO_USER_ID, space?: Space): Observable<Reservation> {
    if (space?.enabled === false) {
      return throwError(() => new Error('Este espacio está deshabilitado y no acepta nuevas reservas.'));
    }
    if (!data.date || !data.startTime || !data.endTime) {
      return throwError(() => new Error('Debes completar la fecha y el horario.'));
    }
    if (!isWithinBookingHorizon(data.date)) {
      return throwError(() => new Error('Solo puedes reservar fechas dentro de los próximos seis meses.'));
    }
    if (data.startTime >= data.endTime) {
      return throwError(() => new Error('La hora final debe ser posterior a la inicial.'));
    }
    if (!Number.isInteger(data.attendees) || data.attendees < 1) {
      return throwError(() => new Error('La cantidad de asistentes no es válida.'));
    }

    // Política: de 1 a 4 horas consecutivas por reserva.
    const durationMinutes = this.toMinutes(data.endTime) - this.toMinutes(data.startTime);
    if (durationMinutes > 240) {
      return throwError(() => new Error('Una reserva puede durar como máximo 4 horas consecutivas.'));
    }

    const start = new Date(`${data.date}T${data.startTime}:00`);
    const hoursInAdvance = (start.getTime() - Date.now()) / 3_600_000;
    if (Number.isNaN(start.getTime()) || hoursInAdvance < 24) {
      return throwError(() => new Error('La reserva debe hacerse con al menos 24 horas de anticipación.'));
    }

    if (space) {
      const scheduleError = this.validateSpaceSchedule(space, data.date, data.startTime, data.endTime);
      if (scheduleError) {
        return throwError(() => new Error(scheduleError));
      }
    }

    const availabilityError = this.validateAvailability(
      data.spaceId, data.date, data.startTime, data.endTime, userId
    );
    if (availabilityError) {
      return throwError(() => new Error(availabilityError));
    }

    const reservation: Reservation = {
      ...data,
      id: `res-${Date.now()}`,
      status: ReservationStatus.Pending,
      userId,
      createdAt: new Date().toISOString(),
      totalCost: this.calculateCost(data.hourlyRate, data.startTime, data.endTime)
    };

    this.save([reservation, ...this.reservations$.value]);
    return of(reservation).pipe(delay(180));
  }

  /** Valida disponibilidad aunque la solicitud provenga de una URL manipulada. */
  validateAvailability(
    spaceId: number,
    date: string,
    startTime: string,
    endTime: string,
    userId: string
  ): string | null {
    const sameSpaceAndDay = this.reservations$.value.filter(reservation =>
      reservation.spaceId === spaceId && reservation.date === date
    );
    if (this.hasOverlap(sameSpaceAndDay, startTime, endTime)) {
      return 'El espacio ya está reservado en ese horario.';
    }
    if (this.violatesSeparation(sameSpaceAndDay, userId, startTime, endTime)) {
      return 'Debes dejar una separación de al menos 4 horas respecto a tus otras reservas de este espacio en el mismo día.';
    }
    return null;
  }

  hasOverlap(
    reservations: Reservation[],
    start: string,
    end: string,
    excludedReservationId?: string
  ): boolean {
    return reservations.some(reservation =>
      reservation.id !== excludedReservationId &&
      this.isActive(reservation) &&
      start < reservation.endTime &&
      end > reservation.startTime
    );
  }

  /** Verdadero si el rango queda a menos de 4 horas de otra reserva propia vigente. */
  private violatesSeparation(
    dayReservations: Reservation[],
    userId: string,
    startTime: string,
    endTime: string
  ): boolean {
    const margin = 4 * 60;
    const start = this.toMinutes(startTime);
    const end = this.toMinutes(endTime);

    return dayReservations.some(reservation =>
      reservation.userId === userId &&
      this.isActive(reservation) &&
      start < this.toMinutes(reservation.endTime) + margin &&
      end > this.toMinutes(reservation.startTime) - margin
    );
  }

  modify(
    id: string,
    userId: string,
    changes: UpdateReservationDto
  ): Observable<Reservation> {
    const current = this.findOwn(id, userId);
    if (!current) {
      return throwError(() => new Error('Reserva no encontrada o sin autorización.'));
    }

    const currentRule = this.policy.evaluateModification(current);
    if (!currentRule.allowed) {
      return throwError(() => new Error(currentRule.reason));
    }

    if (!changes.date || !changes.startTime || !changes.endTime) {
      return throwError(() => new Error('Debes completar la fecha y el horario.'));
    }
    if (!isWithinBookingHorizon(changes.date)) {
      return throwError(() => new Error('Solo puedes reservar fechas dentro de los próximos seis meses.'));
    }
    if (changes.startTime >= changes.endTime) {
      return throwError(() => new Error('La hora final debe ser posterior a la inicial.'));
    }

    const targetSpaceId = changes.spaceId ?? current.spaceId;
    const targetSpace = this.spaceService?.getSnapshot(targetSpaceId);
    if (changes.spaceId !== undefined && !targetSpace) {
      return throwError(() => new Error('El espacio seleccionado ya no existe.'));
    }
    if (targetSpace?.enabled === false) {
      return throwError(() => new Error('Este espacio está deshabilitado y no acepta nuevas reservas.'));
    }
    if (targetSpace && current.attendees > targetSpace.capacity) {
      return throwError(() => new Error(
        `El espacio admite hasta ${targetSpace.capacity} asistentes; la reserva tiene ${current.attendees}.`
      ));
    }
    if (targetSpace) {
      const scheduleError = this.validateSpaceSchedule(
        targetSpace, changes.date, changes.startTime, changes.endTime
      );
      if (scheduleError) {
        return throwError(() => new Error(scheduleError));
      }
    }

    const proposedStart = new Date(`${changes.date}T${changes.startTime}:00`);
    const hoursInAdvance = (proposedStart.getTime() - Date.now()) / 3_600_000;
    if (Number.isNaN(proposedStart.getTime()) || hoursInAdvance < 24) {
      return throwError(() => new Error('La reserva debe hacerse con al menos 24 horas de anticipación.'));
    }

    const durationMinutes = this.toMinutes(changes.endTime) - this.toMinutes(changes.startTime);
    if (durationMinutes > 240) {
      return throwError(() => new Error('Una reserva puede durar como máximo 4 horas consecutivas.'));
    }

    const proposal: Reservation = {
      ...current,
      ...changes,
      spaceId: targetSpaceId,
      spaceName: targetSpace?.name ?? current.spaceName,
      hourlyRate: targetSpace?.hourlyRate ?? current.hourlyRate
    };
    const proposedRule = this.policy.evaluateModification(proposal);
    if (!proposedRule.allowed) {
      return throwError(() => new Error(proposedRule.reason));
    }

    const sameSpaceAndDay = this.reservations$.value.filter(reservation =>
      reservation.spaceId === targetSpaceId && reservation.date === changes.date
    );
    if (this.hasOverlap(
      sameSpaceAndDay,
      changes.startTime,
      changes.endTime,
      current.id
    )) {
      return throwError(() => new Error('El espacio ya está reservado en ese horario.'));
    }
    if (this.violatesSeparation(
      sameSpaceAndDay.filter(reservation => reservation.id !== current.id),
      userId,
      changes.startTime,
      changes.endTime
    )) {
      return throwError(() => new Error(
        'Debes dejar una separación de al menos 4 horas respecto a tus otras reservas de este espacio en el mismo día.'
      ));
    }

    const updated: Reservation = {
      ...current,
      ...proposal,
      status: ReservationStatus.Pending,
      adminNote: undefined,
      receipt: undefined,
      report: undefined,
      reportedAt: undefined,
      totalCost: proposal.hourlyRate === undefined
        ? current.totalCost
        : this.calculateCost(proposal.hourlyRate, changes.startTime, changes.endTime),
      updatedAt: new Date().toISOString()
    };

    this.save(this.reservations$.value.map(reservation =>
      reservation.id === id ? updated : reservation
    ));
    return of(updated).pipe(delay(180));
  }

  cancel(id: string, userId: string): Observable<Reservation> {
    const current = this.findOwn(id, userId);
    if (!current) {
      return throwError(() => new Error('Reserva no encontrada o sin autorización.'));
    }

    const rule = this.policy.evaluateCancellation(current);
    if (!rule.allowed) {
      return throwError(() => new Error(rule.reason));
    }

    const now = new Date().toISOString();
    const cancelled: Reservation = {
      ...current,
      status: ReservationStatus.Cancelled,
      updatedAt: now,
      cancelledAt: now
    };

    this.save(this.reservations$.value.map(reservation =>
      reservation.id === id ? cancelled : reservation
    ));
    return of(cancelled).pipe(delay(180));
  }

  /** Administración: aprueba una reserva pendiente y emite su comprobante. */
  approve(id: string, note?: string): Observable<Reservation> {
    return this.changeStatusAsAdmin(id, ReservationStatus.Confirmed, note);
  }

  /** Administración: rechaza una reserva pendiente. */
  reject(id: string, note?: string): Observable<Reservation> {
    return this.changeStatusAsAdmin(id, ReservationStatus.Rejected, note);
  }

  private changeStatusAsAdmin(
    id: string,
    status: ReservationStatus,
    note?: string
  ): Observable<Reservation> {
    const current = this.reservations$.value.find(reservation => reservation.id === id);
    if (!current) {
      return throwError(() => new Error('Reserva no encontrada.'));
    }
    if (current.status !== ReservationStatus.Pending) {
      return throwError(() => new Error('Solo se pueden resolver reservas pendientes.'));
    }

    const updated: Reservation = {
      ...current,
      status,
      adminNote: note,
      updatedAt: new Date().toISOString(),
      receipt: status === ReservationStatus.Confirmed
        ? this.generateReceipt()
        : current.receipt
    };

    this.save(this.reservations$.value.map(reservation =>
      reservation.id === id ? updated : reservation
    ));
    return of(updated).pipe(delay(180));
  }

  /** Administración: publica (o reemplaza) el reporte cuando la reserva ya terminó. */
  publishReport(id: string, text: string): Observable<Reservation> {
    const current = this.reservations$.value.find(reservation => reservation.id === id);
    if (!current) {
      return throwError(() => new Error('Reserva no encontrada.'));
    }
    if (current.status !== ReservationStatus.Confirmed) {
      return throwError(() => new Error('Solo se puede publicar un reporte sobre reservas confirmadas.'));
    }
    if (!this.hasEnded(current)) {
      return throwError(() => new Error('El reporte estará disponible cuando termine el horario reservado.'));
    }
    if (this.isExpired(current)) {
      return throwError(() => new Error('El plazo de tres días para reportar esta reserva ya venció.'));
    }
    if (!text.trim()) {
      return throwError(() => new Error('El reporte no puede estar vacío.'));
    }

    const updated: Reservation = {
      ...current,
      report: text.trim(),
      reportedAt: new Date().toISOString()
    };

    this.save(this.reservations$.value.map(reservation =>
      reservation.id === id ? updated : reservation
    ));
    return of(updated).pipe(delay(180));
  }

  /** Folio correlativo del comprobante, p. ej. NYC-2026-0003. */
  private generateReceipt(): string {
    const sequence = this.reservations$.value
      .filter(reservation => reservation.receipt !== undefined).length + 1;
    return `NYC-${new Date().getFullYear()}-${String(sequence).padStart(4, '0')}`;
  }

  hasEnded(reservation: Reservation, now = new Date()): boolean {
    const end = new Date(`${reservation.endDate ?? reservation.date}T${reservation.endTime}:00`);
    return !Number.isNaN(end.getTime()) && end.getTime() <= now.getTime();
  }

  canPublishReport(reservation: Reservation, now = new Date()): boolean {
    return reservation.status === ReservationStatus.Confirmed &&
      this.hasEnded(reservation, now) && !this.isExpired(reservation, now);
  }

  removeFromHistory(id: string, userId: string): Observable<void> {
    const current = this.findOwn(id, userId);
    if (!current) {
      return throwError(() => new Error('Reserva no encontrada o sin autorización.'));
    }
    if (current.status === ReservationStatus.Pending || !this.hasEnded(current)) {
      return throwError(() => new Error('Solo puedes eliminar del historial una reserva cuyo horario ya terminó.'));
    }
    this.save(this.reservations$.value.filter(reservation => reservation.id !== id));
    return of(void 0).pipe(delay(180));
  }

  private findOwn(id: string, userId: string): Reservation | undefined {
    return this.reservations$.value.find(reservation =>
      reservation.id === id && reservation.userId === userId
    );
  }

  private isActive(reservation: Reservation): boolean {
    return reservation.status === ReservationStatus.Pending ||
      reservation.status === ReservationStatus.Confirmed;
  }

  private read(): Reservation[] {
    try {
      return JSON.parse(localStorage.getItem(RESERVATIONS_KEY) ?? '[]') as Reservation[];
    } catch {
      return [];
    }
  }

  private notExpired(reservations: Reservation[], now = new Date()): Reservation[] {
    return reservations.filter(reservation => !this.isExpired(reservation, now));
  }

  private isExpired(reservation: Reservation, now = new Date()): boolean {
    // No purgar solicitudes pendientes: el administrador todavía debe resolverlas.
    if (reservation.status === ReservationStatus.Pending) { return false; }
    const end = new Date(`${reservation.endDate ?? reservation.date}T${reservation.endTime}:00`);
    if (Number.isNaN(end.getTime())) { return false; }
    return now.getTime() >= end.getTime() + 3 * 24 * 60 * 60 * 1000;
  }

  private purgeExpired(): void {
    const currentList = this.reservations$.value;
    const kept = this.notExpired(currentList);
    if (kept.length !== currentList.length) {
      this.save(kept);
    }
  }

  private save(reservations: Reservation[]): void {
    localStorage.setItem(RESERVATIONS_KEY, JSON.stringify(reservations));
    this.reservations$.next(reservations);
  }

  private calculateCost(rate: number, start: string, end: string): number {
    const minutes = this.toMinutes(end) - this.toMinutes(start);
    return Math.max(0, minutes / 60) * rate;
  }

  private validateSpaceSchedule(space: Space, date: string, startTime: string, endTime: string): string | null {
    const day = new Date(`${date}T12:00:00`).getDay() || 7;
    const openDays = space.availableDays ?? [1, 2, 3, 4, 5];
    if (!openDays.includes(day)) {
      return 'El espacio no recibe reservas ese día.';
    }
    const opening = this.toMinutes(space.openingTime);
    const lastStart = this.toMinutes(space.closingTime);
    const start = this.toMinutes(startTime);
    const end = this.toMinutes(endTime);
    if (start < opening || start > lastStart || end > Math.min(24 * 60, lastStart + 60)) {
      return 'El horario está fuera de los bloques reservables del espacio.';
    }
    return null;
  }

  private toMinutes(hour: string): number {
    const [hours, minutes] = hour.split(':').map(Number);
    return (hours * 60) + minutes;
  }

  private createDemoData(): Reservation[] {
    return [
      this.createBusyDemoReservation(),
      {
        id: 'res-demo-001',
        spaceId: 1,
        spaceName: 'Cancha Deportiva Riverside',
        date: this.futureDate(4),
        startTime: '10:00',
        endTime: '12:00',
        status: ReservationStatus.Pending,
        attendees: 18,
        purpose: 'Entrenamiento deportivo comunitario',
        userId: DEMO_USER_ID,
        createdAt: new Date().toISOString(),
        hourlyRate: 25,
        totalCost: 50
      },
      {
        id: 'res-demo-002',
        spaceId: 2,
        spaceName: 'Salón Comunitario Brooklyn Heights',
        date: this.futureDate(7),
        startTime: '15:00',
        endTime: '18:00',
        status: ReservationStatus.Confirmed,
        attendees: 45,
        purpose: 'Reunión de la junta de vecinos',
        userId: DEMO_USER_ID,
        createdAt: new Date().toISOString(),
        hourlyRate: 40,
        totalCost: 120,
        receipt: `NYC-${new Date().getFullYear()}-0001`
      },
      this.createExtraDemoReservation()
    ];
  }

  private createBusyDemoReservation(): Reservation {
    return this.createReportDemoReservation('res-demo-ocupada', new Date());
  }

  private createReportDemoReservation(id: string, now: Date): Reservation {
    const start = new Date(now);
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    return {
      id,
      spaceId: 1,
      spaceName: 'Cancha Deportiva Riverside (reserva de prueba para reportes)',
      date: this.localDate(start),
      endDate: this.localDate(end),
      startTime: this.localTime(start),
      endTime: this.localTime(end),
      status: ReservationStatus.Confirmed,
      attendees: 12,
      purpose: 'Reserva de demostración vigente para probar reportes ciudadanos.',
      userId: DEMO_USER_ID,
      createdAt: now.toISOString(),
      hourlyRate: 0,
      totalCost: 0,
      receipt: `NYC-${now.getFullYear()}-PRUEBA`
    };
  }

  private ensureReportDemoReservation(reservations: Reservation[], now: Date): Reservation[] {
    const demoReservations = reservations.filter(reservation =>
      reservation.id === 'res-demo-ocupada' || reservation.id.startsWith('res-demo-reporte-')
    );
    const submittedReportIds = this.readSubmittedReportReservationIds();
    const usable = demoReservations.find(reservation =>
      reservation.userId === DEMO_USER_ID &&
      reservation.status === ReservationStatus.Confirmed &&
      !submittedReportIds.has(reservation.id) &&
      this.isWithinReservation(reservation, now)
    );
    if (usable) { return reservations; }

    const reusable = demoReservations.find(reservation =>
      reservation.userId === DEMO_USER_ID && !submittedReportIds.has(reservation.id)
    );
    const replacement = this.createReportDemoReservation(
      reusable?.id ?? `res-demo-reporte-${Date.now()}`,
      now
    );
    return reusable
      ? reservations.map(reservation => reservation.id === reusable.id ? replacement : reservation)
      : [replacement, ...reservations];
  }

  private isWithinReservation(reservation: Reservation, now: Date): boolean {
    const start = new Date(`${reservation.date}T${reservation.startTime}:00`);
    const end = new Date(`${reservation.endDate ?? reservation.date}T${reservation.endTime}:00`);
    return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) &&
      now.getTime() >= start.getTime() && now.getTime() < end.getTime();
  }

  private readSubmittedReportReservationIds(): Set<string> {
    try {
      const reports: unknown = JSON.parse(localStorage.getItem('citizenReports') ?? '[]');
      if (!Array.isArray(reports)) { return new Set(); }
      return new Set(reports
        .filter(report => report && typeof report.reservationId === 'string')
        .map(report => (report as { reservationId: string }).reservationId));
    } catch {
      return new Set();
    }
  }

  private localDate(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }

  private localTime(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  private createExtraDemoReservation(): Reservation {
    return {
      id: 'res-demo-003',
      spaceId: 3,
      spaceName: 'Plaza Cívica Queens',
      date: this.futureDate(10),
      startTime: '17:00',
      endTime: '19:00',
      status: ReservationStatus.Confirmed,
      attendees: 60,
      purpose: 'Feria cultural comunitaria',
      userId: DEMO_USER_ID,
      createdAt: new Date().toISOString(),
      hourlyRate: 0,
      totalCost: 0,
      receipt: `NYC-${new Date().getFullYear()}-0002`
    };
  }

  private futureDate(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() + days);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
