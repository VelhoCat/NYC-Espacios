import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject, Observable, map } from 'rxjs';

import { ADMIN_RECIPIENT } from '../models/app-notification';
import { CitizenReport, CitizenReportStatus, REPORT_RETENTION_DAYS } from '../models/citizen-report';
import { Reservation } from '../models/reservation';
import { ReservationStatus } from '../models/reservation-status';
import { User } from '../models/user';
import { NotificationService } from './notification.service';
import { reservationEnd, reservationStart } from './reservation-time';

const CITIZEN_REPORTS_KEY = 'citizenReports';

function isCitizenReport(value: unknown): value is CitizenReport {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const report = value as Record<string, unknown>;
  const requiredFieldsValid = ['id', 'reservationId', 'userId', 'userName', 'userEmail',
    'spaceName', 'reservationDate', 'subject', 'description', 'createdAt']
    .every(field => typeof report[field] === 'string');
  const statusValid = report['status'] === undefined ||
    report['status'] === 'pending' || report['status'] === 'accepted' || report['status'] === 'rejected';
  return requiredFieldsValid && statusValid;
}

@Injectable({ providedIn: 'root' })
export class CitizenReportService {
  private readonly reports$ = new BehaviorSubject<CitizenReport[]>(this.read());

  constructor(@Optional() private notifications?: NotificationService) { }

  /** Todos los reportes (vista de administración). */
  list(): Observable<CitizenReport[]> {
    return this.reports$.asObservable();
  }

  /**
   * "Mis reportes" del ciudadano: sin los que eliminó ni los resueltos hace más de
   * REPORT_RETENTION_DAYS días (así no se acumulan).
   */
  listForUser(userId: string, now = new Date()): Observable<CitizenReport[]> {
    return this.reports$.pipe(map(reports => reports
      .filter(report => report.userId === userId && this.isVisibleForUser(report, now))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))));
  }

  isVisibleForUser(report: CitizenReport, now = new Date()): boolean {
    if (report.hiddenForUser) {
      return false;
    }
    if (report.status === 'pending' || !report.resolvedAt) {
      return true;
    }
    const limit = new Date(report.resolvedAt).getTime() + REPORT_RETENTION_DAYS * 86_400_000;
    return now.getTime() < limit;
  }

  /**
   * El ciudadano elimina un reporte de su lista.
   * - Pendiente: se retira (administración ya no lo verá).
   * - Resuelto: se oculta solo para el ciudadano; administración conserva el registro.
   * Devuelve el reporte afectado.
   */
  removeForUser(id: string, userId: string): CitizenReport {
    const report = this.reports$.value.find(item => item.id === id && item.userId === userId);
    if (!report) {
      throw new Error('No se encontró el reporte o no te pertenece.');
    }
    if (report.status === 'pending') {
      this.save(this.reports$.value.filter(item => item.id !== id));
      return report;
    }
    const hidden = { ...report, hiddenForUser: true };
    this.save(this.reports$.value.map(item => item.id === id ? hidden : item));
    return hidden;
  }

  resolve(id: string, status: Exclude<CitizenReportStatus, 'pending'>, detail: string): CitizenReport {
    const report = this.reports$.value.find(item => item.id === id);
    if (!report) {
      throw new Error('No se encontró el reporte seleccionado.');
    }
    const cleanDetail = detail.trim();
    if (!cleanDetail) {
      throw new Error('Debes escribir el detalle de la decisión.');
    }
    if (report.status !== 'pending') {
      throw new Error('Este reporte ya fue resuelto.');
    }
    const updated = { ...report, status, resolutionDetail: cleanDetail, resolvedAt: new Date().toISOString() };
    this.save(this.reports$.value.map(item => item.id === id ? updated : item));
    this.notifications?.push({
      recipient: report.userId,
      title: status === 'accepted' ? 'Tu reporte fue aceptado' : 'Tu reporte fue rechazado',
      message: `"${report.subject}" (${report.spaceName}). Respuesta: ${cleanDetail}`,
      link: '/reportes'
    });
    return updated;
  }

  canReport(reservation: Reservation, now = new Date()): boolean {
    if (reservation.status !== ReservationStatus.Confirmed) {
      return false;
    }
    const start = reservationStart(reservation);
    const end = reservationEnd(reservation);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return false;
    }
    const deadline = end.getTime() + 3 * 24 * 60 * 60 * 1000;
    return now.getTime() >= start.getTime() && now.getTime() < deadline;
  }

  create(reservation: Reservation, user: User, subject: string, description: string): CitizenReport {
    const cleanSubject = subject.trim();
    const cleanDescription = description.trim();
    if (reservation.userId !== user.id) {
      throw new Error('Solo puedes reportar una de tus propias reservas.');
    }
    if (!this.canReport(reservation)) {
      throw new Error('Puedes reportar desde que comienza la reserva y hasta tres días después de que termina.');
    }
    if (this.reports$.value.some(report =>
      report.userId === user.id && report.reservationId === reservation.id
    )) {
      throw new Error('Ya enviaste un reporte para esta reserva.');
    }
    if (!cleanSubject || !cleanDescription) {
      throw new Error('Completa el asunto y la descripción del reporte.');
    }

    const report: CitizenReport = {
      id: `reporte-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      reservationId: reservation.id,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      spaceName: reservation.spaceName,
      reservationDate: reservation.date,
      subject: cleanSubject,
      description: cleanDescription,
      createdAt: new Date().toISOString(),
      status: 'pending'
    };
    this.save([report, ...this.reports$.value]);
    this.notifications?.push({
      recipient: ADMIN_RECIPIENT,
      title: 'Nuevo reporte ciudadano',
      message: `${report.subject} · ${report.spaceName}`,
      link: '/admin/reportes'
    });
    return report;
  }

  private read(): CitizenReport[] {
    const text = localStorage.getItem(CITIZEN_REPORTS_KEY);
    if (text === null) {
      return [];
    }

    const reports: unknown = JSON.parse(text);
    if (!Array.isArray(reports) || !reports.every(isCitizenReport)) {
      throw new Error('Los reportes recibidos no tienen un formato válido.');
    }
    return reports.map(report => ({ ...report, status: report.status ?? 'pending' }));
  }

  private save(reports: CitizenReport[]): CitizenReport[] {
    localStorage.setItem(CITIZEN_REPORTS_KEY, JSON.stringify(reports));
    this.reports$.next(reports);
    return reports;
  }
}
