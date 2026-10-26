import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

import { CitizenReport } from '../models/citizen-report';
import { Reservation } from '../models/reservation';
import { User } from '../models/user';

const CITIZEN_REPORTS_KEY = 'citizenReports';

function isCitizenReport(value: unknown): value is CitizenReport {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const report = value as Record<string, unknown>;
  return ['id', 'reservationId', 'userId', 'userName', 'userEmail',
    'spaceName', 'reservationDate', 'subject', 'description', 'createdAt']
    .every(field => typeof report[field] === 'string');
}

@Injectable({ providedIn: 'root' })
export class CitizenReportService {
  private readonly reports$ = new BehaviorSubject<CitizenReport[]>(this.read());

  list(): Observable<CitizenReport[]> {
    return this.reports$.asObservable();
  }

  create(reservation: Reservation, user: User, subject: string, description: string): CitizenReport {
    const cleanSubject = subject.trim();
    const cleanDescription = description.trim();
    if (reservation.userId !== user.id) {
      throw new Error('Solo puedes reportar una de tus propias reservas.');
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
      createdAt: new Date().toISOString()
    };
    this.save([report, ...this.reports$.value]);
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
    return reports;
  }

  private save(reports: CitizenReport[]): void {
    localStorage.setItem(CITIZEN_REPORTS_KEY, JSON.stringify(reports));
    this.reports$.next(reports);
  }
}
