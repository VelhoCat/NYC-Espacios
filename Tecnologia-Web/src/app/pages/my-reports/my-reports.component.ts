import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { CitizenReport, CitizenReportStatus, REPORT_RETENTION_DAYS } from '../../models/citizen-report';
import { AuthService } from '../../services/auth.service';
import { CitizenReportService } from '../../services/citizen-report.service';

type ReportFilter = CitizenReportStatus | 'todos';

const STATUS_LABEL: Record<CitizenReportStatus, string> = {
  pending: 'En revisión',
  accepted: 'Aceptado',
  rejected: 'Rechazado'
};

/**
 * Página "Mis reportes" (/reportes).
 * Para que no se acumulen: el ciudadano puede eliminar los suyos y los resueltos
 * se ocultan solos después de REPORT_RETENTION_DAYS días.
 */
@Component({
  selector: 'app-my-reports',
  templateUrl: './my-reports.component.html',
  styleUrls: ['./my-reports.component.css']
})
export class MyReportsComponent implements OnInit, OnDestroy {

  reports: CitizenReport[] = [];
  filter: ReportFilter = 'todos';
  confirmingId: string | null = null;
  message = '';

  readonly retentionDays = REPORT_RETENTION_DAYS;
  readonly statusLabel = STATUS_LABEL;
  readonly filters: { value: ReportFilter; label: string }[] = [
    { value: 'todos', label: 'Todos' },
    { value: 'pending', label: STATUS_LABEL.pending },
    { value: 'accepted', label: STATUS_LABEL.accepted },
    { value: 'rejected', label: STATUS_LABEL.rejected }
  ];

  private sub?: Subscription;

  constructor(private reportService: CitizenReportService, private auth: AuthService) { }

  ngOnInit(): void {
    const user = this.auth.getCurrentUser();
    if (user) {
      this.sub = this.reportService.listForUser(user.id).subscribe(reports => this.reports = reports);
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get visibleReports(): CitizenReport[] {
    return this.filter === 'todos'
      ? this.reports
      : this.reports.filter(report => report.status === this.filter);
  }

  count(filter: ReportFilter): number {
    return filter === 'todos' ? this.reports.length : this.reports.filter(r => r.status === filter).length;
  }

  setFilter(filter: ReportFilter): ReportFilter {
    this.filter = filter;
    return filter;
  }

  askRemove(report: CitizenReport): string {
    this.confirmingId = report.id;
    this.message = '';
    return report.id;
  }

  cancelRemove(): boolean {
    this.confirmingId = null;
    return true;
  }

  /** Elimina (o retira, si está en revisión) el reporte. Devuelve si se pudo. */
  remove(report: CitizenReport): boolean {
    const user = this.auth.getCurrentUser();
    if (!user) {
      return false;
    }
    try {
      this.reportService.removeForUser(report.id, user.id);
      this.message = report.status === 'pending'
        ? 'Reporte retirado: administración ya no lo verá.'
        : 'Reporte eliminado de tu lista.';
      this.confirmingId = null;
      return true;
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'No se pudo eliminar el reporte.';
      return false;
    }
  }

  /** Días que le quedan visible a un reporte resuelto (null si sigue en revisión). */
  daysLeft(report: CitizenReport, now = new Date()): number | null {
    if (report.status === 'pending' || !report.resolvedAt) {
      return null;
    }
    const limit = new Date(report.resolvedAt).getTime() + REPORT_RETENTION_DAYS * 86_400_000;
    return Math.max(0, Math.ceil((limit - now.getTime()) / 86_400_000));
  }

  readableDate(date: string): string {
    return date.split('-').reverse().join('/');
  }

  byId(index: number, report: CitizenReport): string {
    return report.id;
  }
}
