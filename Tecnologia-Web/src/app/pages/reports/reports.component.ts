import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { Space } from '../../models/space.model';
import { ReservationService } from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';
import { CitizenReportService } from '../../services/citizen-report.service';
import { CitizenReport, CitizenReportStatus } from '../../models/citizen-report';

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
    if (reservation.status !== ReservationStatus.Confirmed) { return reservation.status; }
    const start = new Date(`${reservation.date}T${reservation.startTime}:00`);
    const end = new Date(`${reservation.endDate ?? reservation.date}T${reservation.endTime}:00`);
    return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) &&
      this.now.getTime() >= start.getTime() && this.now.getTime() < end.getTime()
      ? ReservationStatus.InUse
      : ReservationStatus.Confirmed;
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

  private durationHours(r: Reservation): number {
    return Number(r.endTime.split(':')[0]) - Number(r.startTime.split(':')[0]);
  }

  get totalReports(): number {
    return this.citizenReports.length;
  }

  reportStatusLabel(report: CitizenReport): string {
    if (report.status === 'accepted') { return 'Aceptado'; }
    if (report.status === 'rejected') { return 'Rechazado'; }
    return 'Pendiente de revisión';
  }

  beginResolution(report: CitizenReport, status: Exclude<CitizenReportStatus, 'pending'>): void {
    this.message = '';
    this.error = '';
    this.reportBeingResolved = report;
    this.resolutionStatus = status;
    this.resolutionDetail = '';
  }

  cancelResolution(): void {
    this.reportBeingResolved = null;
    this.resolutionStatus = null;
    this.resolutionDetail = '';
  }

  resolveCitizenReport(): void {
    const report = this.reportBeingResolved;
    const status = this.resolutionStatus;
    if (!report || !status) { return; }
    this.message = '';
    this.error = '';
    try {
      this.reportsService.resolve(report.id, status, this.resolutionDetail);
      this.message = status === 'accepted' ? 'Reporte aceptado.' : 'Reporte marcado como no aceptado.';
      this.cancelResolution();
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudo actualizar el reporte.';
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
