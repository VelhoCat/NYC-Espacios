import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { CitizenReport } from '../../models/citizen-report';
import { ReservationService } from '../../services/reservation.service';
import { AuthService } from '../../services/auth.service';
import { ReservationPolicyService } from '../../services/reservation-policy.service';
import { CitizenReportService } from '../../services/citizen-report.service';

/** Segmento de la barra de estados (cuántas reservas hay en cada estado). */
export interface StatusSlice {
  status: ReservationStatus;
  label: string;
  count: number;
  percent: number;
}

/** Resumen numérico de las reservas del usuario. */
export interface ReservationStats {
  total: number;
  upcoming: number;
  nextDate: string | null;
  daysUntilNext: number | null;
  hoursBooked: number;
  totalSpent: number;
  favoriteSpace: string | null;
  favoriteSpaceCount: number;
  approvalRate: number | null;
  byStatus: StatusSlice[];
}

type ReservationFilter = ReservationStatus | 'Todas';

/**
 * Pestaña "Mis reservas" de Espacios Públicos. Se muestra dentro de Inicio (HomeComponent);
 * con @Output avisa al padre cuando el usuario quiere hacer una nueva reserva.
 */
@Component({
  selector: 'app-reservations',
  templateUrl: './reservations.component.html',
  styleUrls: ['./reservations.component.css']
})
export class ReservationsComponent implements OnInit, OnDestroy {

  /** El usuario pidió crear una reserva: el padre cambia a la pestaña de espacios. */
  @Output() newReservation = new EventEmitter<void>();

  reservations: Reservation[] = [];
  stats: ReservationStats | null = null;
  citizenReports: CitizenReport[] = [];
  loading = true;
  reservationToCancel: Reservation | null = null;
  reservationToReport: Reservation | null = null;
  reportSubject = '';
  reportDescription = '';
  message = '';
  errorMessage = false;
  reservationFilter: ReservationFilter = 'Todas';
  now = new Date();

  readonly statusConfig = STATUS_CONFIG;
  readonly reservationFilters: { value: ReservationFilter; label: string }[] = [
    { value: 'Todas', label: 'Todas' },
    { value: ReservationStatus.InUse, label: 'En uso' },
    { value: ReservationStatus.Confirmed, label: 'Confirmadas' },
    { value: ReservationStatus.Pending, label: 'En espera' },
    { value: ReservationStatus.Rejected, label: 'Rechazadas' },
    { value: ReservationStatus.Cancelled, label: 'Canceladas' }
  ];
  private readonly subs = new Subscription();
  private clock?: ReturnType<typeof setInterval>;

  constructor(
    private reservationService: ReservationService,
    private citizenReportService: CitizenReportService,
    private policy: ReservationPolicyService,
    private route: ActivatedRoute,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    this.clock = setInterval(() => {
      this.now = new Date();
      if (this.reservations.length > 0) {
        this.stats = this.calculateStats(this.reservations, this.now);
      }
    }, 30_000);
    if (this.route.snapshot.queryParamMap.get('creada') === '1') {
      this.showMessage('Reserva creada correctamente.');
    }
    const user = this.auth.getCurrentUser();
    if (!user) {
      this.loading = false;
      return;
    }
    this.subs.add(this.reservationService.listByUser(user.id)
      .subscribe(reservations => {
        this.reservations = [...reservations].sort((a, b) =>
          `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`)
        );
        this.stats = this.calculateStats(this.reservations);
        this.loading = false;
      }));
    this.subs.add(this.citizenReportService.list().subscribe(reports => {
      this.citizenReports = reports.filter(report => report.userId === user.id);
    }));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.clock) { clearInterval(this.clock); }
  }

  get activeReservations(): Reservation[] {
    return this.reservations.filter(reservation =>
      !this.isInHistory(reservation) && this.matchesFilter(reservation)
    );
  }

  get history(): Reservation[] {
    return this.reservations.filter(reservation =>
      this.isInHistory(reservation) && this.matchesFilter(reservation)
    );
  }

  private matchesFilter(reservation: Reservation): boolean {
    return this.reservationFilter === 'Todas' || this.displayStatus(reservation) === this.reservationFilter;
  }

  isInHistory(reservation: Reservation): boolean {
    if (reservation.status === ReservationStatus.Pending) { return false; }
    return this.reservationService.hasEnded(reservation);
  }

  statusClass(reservation: Reservation): string {
    return STATUS_CONFIG[this.displayStatus(reservation)].cssClass;
  }

  statusLabel(reservation: Reservation): string {
    return STATUS_CONFIG[this.displayStatus(reservation)].label;
  }

  displayStatus(reservation: Reservation, now = this.now): ReservationStatus {
    if (reservation.status !== ReservationStatus.Confirmed) { return reservation.status; }
    const start = new Date(`${reservation.date}T${reservation.startTime}:00`);
    const end = new Date(`${reservation.endDate ?? reservation.date}T${reservation.endTime}:00`);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) &&
        now.getTime() >= start.getTime() && now.getTime() < end.getTime()) {
      return ReservationStatus.InUse;
    }
    return ReservationStatus.Confirmed;
  }

  removeFromHistory(reservation: Reservation): void {
    const user = this.auth.getCurrentUser();
    if (!user) { return; }
    this.reservationService.removeFromHistory(reservation.id, user.id).subscribe({
      next: () => this.showMessage('Reserva eliminada del historial.'),
      error: (error: Error) => this.showMessage(error.message, true)
    });
  }

  canReport(reservation: Reservation): boolean {
    return this.citizenReportService.canReport(reservation);
  }

  reportFor(reservation: Reservation): CitizenReport | undefined {
    return this.citizenReports.find(report => report.reservationId === reservation.id);
  }

  requestReport(reservation: Reservation): void {
    if (!this.canReport(reservation)) {
      this.showMessage('Puedes reportar durante el uso de la reserva y hasta tres días después de que termine.', true);
      return;
    }
    if (this.reportFor(reservation)) {
      this.showMessage('Ya enviaste un reporte para esta reserva.', true);
      return;
    }
    this.reservationToReport = reservation;
    this.reportSubject = '';
    this.reportDescription = '';
  }

  closeReportForm(): void {
    this.reservationToReport = null;
  }

  submitCitizenReport(): void {
    const user = this.auth.getCurrentUser();
    if (!user || !this.reservationToReport) {
      this.showMessage('No se pudo identificar la reserva o tu sesión.', true);
      return;
    }
    try {
      this.citizenReportService.create(
        this.reservationToReport, user, this.reportSubject, this.reportDescription
      );
      this.closeReportForm();
      this.showMessage('Reporte enviado a administración.');
    } catch (error) {
      this.showMessage(error instanceof Error ? error.message : 'No se pudo enviar el reporte.', true);
    }
  }

  canManage(reservation: Reservation): boolean {
    return this.policy.evaluateModification(reservation).allowed;
  }

  canCancel(reservation: Reservation): boolean {
    return this.policy.evaluateCancellation(reservation).allowed;
  }

  blockReason(reservation: Reservation): string | undefined {
    if (reservation.status === ReservationStatus.Pending) {
      const modification = this.policy.evaluateModification(reservation);
      if (modification.allowed) { return undefined; }
      return this.policy.evaluateCancellation(reservation).allowed
        ? `No se puede modificar: ${modification.reason} Aún puedes cancelar hasta dos horas antes del inicio.`
        : modification.reason;
    }
    if (reservation.status === ReservationStatus.Confirmed) {
      return this.policy.evaluateCancellation(reservation).reason;
    }
    return undefined;
  }

  requestCancellation(reservation: Reservation): void {
    const result = this.policy.evaluateCancellation(reservation);
    if (!result.allowed) {
      this.showMessage(result.reason ?? 'No se puede cancelar la reserva.', true);
      return;
    }
    this.reservationToCancel = reservation;
  }

  closeConfirmation(): void {
    this.reservationToCancel = null;
  }

  confirmCancellation(): void {
    if (!this.reservationToCancel) { return; }

    const user = this.auth.getCurrentUser();
    if (!user) {
      this.showMessage('Debes iniciar sesión para cancelar una reserva.', true);
      return;
    }
    this.reservationService.cancel(this.reservationToCancel.id, user.id)
      .subscribe({
        next: () => {
          this.reservationToCancel = null;
          this.showMessage('Reserva cancelada. El horario volvió a quedar disponible.');
        },
        error: (error: Error) => this.showMessage(error.message, true)
      });
  }

  /**
   * Calcula el resumen de reservas. Las canceladas y rechazadas cuentan en el total
   * y en la barra de estados, pero no suman horas ni gasto.
   */
  calculateStats(reservations: Reservation[], now = new Date()): ReservationStats {
    const valid = reservations.filter(r =>
      r.status === ReservationStatus.Pending || r.status === ReservationStatus.Confirmed);

    const upcoming = valid
      .filter(r => !this.reservationService.hasEnded(r, now) && this.displayStatus(r, now) !== ReservationStatus.InUse)
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
    const next = upcoming[0] ?? null;

    const hoursBooked = valid.reduce((sum, r) => sum + this.durationHours(r), 0);
    const totalSpent = reservations
      .filter(r => r.status === ReservationStatus.Confirmed)
      .reduce((sum, r) => sum + (r.totalCost || 0), 0);

    // Espacio que más se repite entre las reservas válidas
    const countBySpace = new Map<string, number>();
    for (const r of valid) {
      countBySpace.set(r.spaceName, (countBySpace.get(r.spaceName) ?? 0) + 1);
    }
    let favoriteSpace: string | null = null;
    let favoriteSpaceCount = 0;
    countBySpace.forEach((count, name) => {
      if (count > favoriteSpaceCount) {
        favoriteSpace = name;
        favoriteSpaceCount = count;
      }
    });

    // % de solicitudes ya resueltas por administración que fueron confirmadas
    const confirmed = reservations.filter(r => r.status === ReservationStatus.Confirmed).length;
    const rejected = reservations.filter(r => r.status === ReservationStatus.Rejected).length;
    const resolved = confirmed + rejected;

    const byStatus = Object.values(ReservationStatus).map(status => {
      const count = reservations.filter(r => this.displayStatus(r, now) === status).length;
      return {
        status,
        label: STATUS_CONFIG[status].label,
        count,
        percent: reservations.length ? Math.round((count / reservations.length) * 100) : 0
      };
    });

    return {
      total: reservations.length,
      upcoming: upcoming.length,
      nextDate: next?.date ?? null,
      daysUntilNext: next ? this.daysBetween(now, next.date) : null,
      hoursBooked,
      totalSpent,
      favoriteSpace,
      favoriteSpaceCount,
      approvalRate: resolved ? Math.round((confirmed / resolved) * 100) : null,
      byStatus
    };
  }

  /** Texto corto para la próxima reserva: "hoy", "mañana" o "en N días". */
  nextReservationText(days: number | null): string {
    if (days === null) { return 'Sin reservas próximas'; }
    if (days <= 0) { return 'Hoy'; }
    if (days === 1) { return 'Mañana'; }
    return `En ${days} días`;
  }

  statusSliceClass(status: ReservationStatus): string {
    return 'segmento--' + STATUS_CONFIG[status].cssClass.replace('estado--', '');
  }

  byId(index: number, reservation: Reservation): string {
    return reservation.id;
  }

  private durationHours(reservation: Reservation): number {
    const [startH, startM] = reservation.startTime.split(':').map(Number);
    const [endH, endM] = reservation.endTime.split(':').map(Number);
    return Math.max(0, (endH * 60 + endM - (startH * 60 + startM)) / 60);
  }

  private daysBetween(from: Date, date: string): number {
    const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const target = new Date(date + 'T00:00:00');
    return Math.round((target.getTime() - start.getTime()) / 86_400_000);
  }

  private showMessage(text: string, isError = false): void {
    this.message = text;
    this.errorMessage = isError;
  }

}
