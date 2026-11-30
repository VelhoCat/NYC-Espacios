import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { Space } from '../../models/space.model';
import { ReservationService } from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';
import { CitizenReportService } from '../../services/citizen-report.service';
import { CitizenReport, CitizenReportStatus } from '../../models/citizen-report';

import { displayStatus, reservationHours } from '../../services/reservation-time';

/** HU-19: fila del reporte de uso por espacio. */
export interface SpaceUsage {
  spaceId: number;
  name: string;
  requests: number;
  confirmed: number;
  cancelled: number;
  hours: number;
  revenue: number;
  occupancyPercent: number;
}

@Component({
  selector: 'app-reports',
  templateUrl: './reports.component.html',
  styleUrls: ['./reports.component.css']
})
export class ReportsComponent implements OnInit, OnDestroy {

  reservations: Reservation[] = [];
  spaces: Space[] = [];
  citizenReports: CitizenReport[] = [];

  spaceIdFilter: number | '' = '';
  statusFilter: ReservationStatus | '' = '';

  readonly statusConfig = STATUS_CONFIG;
  readonly statuses = Object.values(ReservationStatus);

  message = '';
  error = '';
  now = new Date();
  reportBeingResolved: CitizenReport | null = null;
  resolutionStatus: Exclude<CitizenReportStatus, 'pending'> | null = null;
  resolutionDetail = '';

  private subs: Subscription[] = [];
  private clock?: ReturnType<typeof setInterval>;

  constructor(
    private reservationService: ReservationService,
    private spaceService: SpaceService,
    private reportsService: CitizenReportService
  ) { }

  ngOnInit(): void {
    this.clock = setInterval(() => this.now = new Date(), 30_000);
    this.subs.push(
      this.reservationService.list().subscribe(reservations => this.reservations = reservations),
      this.spaceService.list().subscribe(spaces => this.spaces = spaces),
      this.reportsService.list().subscribe(reports => this.citizenReports = reports)
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
    if (this.clock) { clearInterval(this.clock); }
  }

  displayStatus(reservation: Reservation): ReservationStatus {
    return displayStatus(reservation, this.now);
  }

  // ---------- Indicadores ----------

  /** Vigente = ocupa horario: pendiente o confirmada */
  private isActive(r: Reservation): boolean {
    return r.status === ReservationStatus.Pending || r.status === ReservationStatus.Confirmed;
  }

  get totalRequests(): number {
    return this.reservations.length;
  }

  get totalConfirmed(): number {
    return this.reservations.filter(r => r.status === ReservationStatus.Confirmed).length;
  }

  get reservedHours(): number {
    return this.reservations
      .filter(r => this.isActive(r))
      .reduce((total, r) => total + this.durationHours(r), 0);
  }

  get estimatedRevenue(): number {
    return this.reservations
      .filter(r => this.isActive(r))
      .reduce((total, r) => total + (r.totalCost ?? 0), 0);
  }

  /** Usa endDate: antes 23:00–00:00 daba -23 horas. */
  private durationHours(r: Reservation): number {
    return reservationHours(r);
  }

  // ---------- HU-19: reporte de uso por espacio ----------

  /**
   * Uso de cada espacio: solicitudes, confirmadas, canceladas, horas e ingresos de las vigentes,
   * y ocupación = horas reservadas / horas que el espacio abre en las próximas 4 semanas.
   */
  get usageBySpace(): SpaceUsage[] {
    return this.spaces.map(space => {
      const own = this.reservations.filter(r => r.spaceId === space.id);
      const active = own.filter(r => this.isActive(r));
      const hours = active.reduce((total, r) => total + this.durationHours(r), 0);
      const openHoursPerDay = Math.max(0, this.toHours(space.closingTime) - this.toHours(space.openingTime) + 1);
      const openHours4Weeks = openHoursPerDay * (space.availableDays ?? [1, 2, 3, 4, 5]).length * 4;
      return {
        spaceId: space.id,
        name: space.name,
        requests: own.length,
        confirmed: own.filter(r => r.status === ReservationStatus.Confirmed).length,
        cancelled: own.filter(r => r.status === ReservationStatus.Cancelled).length,
        hours,
        revenue: active.reduce((total, r) => total + (r.totalCost ?? 0), 0),
        occupancyPercent: openHours4Weeks ? Math.min(100, Math.round((hours / openHours4Weeks) * 100)) : 0
      };
    }).sort((a, b) => b.hours - a.hours);
  }

  /** Descarga el reporte de uso como CSV (se abre en Excel). Devuelve el contenido generado. */
  downloadUsageCsv(): string {
    const header = ['Espacio', 'Solicitudes', 'Confirmadas', 'Canceladas', 'Horas reservadas', 'Ingresos estimados', 'Ocupación 4 semanas (%)'];
    const rows = this.usageBySpace.map(u =>
      [u.name, u.requests, u.confirmed, u.cancelled, u.hours, u.revenue, u.occupancyPercent]);
    const csv = [header, ...rows]
      .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reporte-uso-espacios-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    return csv;
  }

  private toHours(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h + m / 60;
  }

  get totalReports(): number {
    return this.citizenReports.length;
  }

  reportStatusLabel(report: CitizenReport): string {
    if (report.status === 'accepted') { return 'Aceptado'; }
    if (report.status === 'rejected') { return 'Rechazado'; }
    return 'Pendiente de revisión';
  }

  beginResolution(report: CitizenReport, status: Exclude<CitizenReportStatus, 'pending'>): CitizenReport {
    this.message = '';
    this.error = '';
    this.reportBeingResolved = report;
    this.resolutionStatus = status;
    this.resolutionDetail = '';
    return report;
  }

  cancelResolution(): boolean {
    this.reportBeingResolved = null;
    this.resolutionStatus = null;
    this.resolutionDetail = '';
    return true;
  }

  /** Acepta o rechaza el reporte (el ciudadano recibe un aviso). Devuelve si se pudo. */
  resolveCitizenReport(): boolean {
    const report = this.reportBeingResolved;
    const status = this.resolutionStatus;
    if (!report || !status) { return false; }
    this.message = '';
    this.error = '';
    try {
      this.reportsService.resolve(report.id, status, this.resolutionDetail);
      this.message = status === 'accepted'
        ? 'Reporte aceptado. Se avisó al ciudadano.'
        : 'Reporte marcado como no aceptado. Se avisó al ciudadano.';
      this.cancelResolution();
      return true;
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudo actualizar el reporte.';
      return false;
    }
  }

  readableDate(date: string): string {
    return date.split('-').reverse().join('/');
  }

  // ---------- Listado filtrable ----------

  get filteredReservations(): Reservation[] {
    return this.reservations.filter(r => {
      const matchesSpace = this.spaceIdFilter === '' || r.spaceId === Number(this.spaceIdFilter);
      const matchesStatus = this.statusFilter === '' || this.displayStatus(r) === this.statusFilter;
      return matchesSpace && matchesStatus;
    });
  }
}
