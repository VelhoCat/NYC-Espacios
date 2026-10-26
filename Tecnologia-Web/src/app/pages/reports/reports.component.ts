import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { Space } from '../../models/space.model';
import { ReservationService } from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';
import { CitizenReportService } from '../../services/citizen-report.service';
import { CitizenReport } from '../../models/citizen-report';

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

  /** Borradores de reporte por id de reserva. */
  drafts: Record<string, string> = {};

  /** id de la reserva cuyo reporte publicado se está editando. */
  editingId: string | null = null;

  message = '';
  error = '';

  private subs: Subscription[] = [];

  constructor(
    private reservationService: ReservationService,
    private spaceService: SpaceService,
    private reportsService: CitizenReportService
  ) { }

  ngOnInit(): void {
    this.subs.push(
      this.reservationService.list().subscribe(reservations => this.reservations = reservations),
      this.spaceService.list().subscribe(spaces => this.spaces = spaces),
      this.reportsService.list().subscribe(reports => this.citizenReports = reports)
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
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

  // ---------- Reportes por reserva ----------

  /** Reservas confirmadas: sobre ellas se publican los reportes. */
  get confirmedReservations(): Reservation[] {
    return this.reservations.filter(r => r.status === ReservationStatus.Confirmed);
  }

  get totalReports(): number {
    return this.reservations.filter(r => r.report !== undefined).length;
  }

  canReport(reservation: Reservation): boolean {
    return this.reservationService.canPublishReport(reservation);
  }

  editReport(reservation: Reservation): void {
    this.editingId = reservation.id;
    this.drafts[reservation.id] = reservation.report ?? '';
  }

  cancelReport(reservation: Reservation): void {
    this.editingId = this.editingId === reservation.id ? null : this.editingId;
    delete this.drafts[reservation.id];
  }

  publishReport(reservation: Reservation): void {
    this.message = '';
    this.error = '';

    const text = (this.drafts[reservation.id] ?? '').trim();
    if (!text) {
      this.error = 'Escribe el reporte antes de publicarlo.';
      return;
    }

    this.reservationService.publishReport(reservation.id, text).subscribe({
      next: updated => {
        delete this.drafts[reservation.id];
        this.editingId = null;
        this.message = `Reporte publicado en la reserva de ${updated.spaceName} (${updated.date}).`;
      },
      error: (e: Error) => this.error = e.message
    });
  }

  readableDate(date: string): string {
    return date.split('-').reverse().join('/');
  }

  // ---------- Listado filtrable ----------

  get filteredReservations(): Reservation[] {
    return this.reservations.filter(r => {
      const matchesSpace = this.spaceIdFilter === '' || r.spaceId === Number(this.spaceIdFilter);
      const matchesStatus = this.statusFilter === '' || r.status === this.statusFilter;
      return matchesSpace && matchesStatus;
    });
  }
}
