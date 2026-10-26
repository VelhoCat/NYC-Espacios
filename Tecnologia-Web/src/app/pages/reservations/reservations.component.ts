import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { ReservationService } from '../../services/reservation.service';
import { AuthService } from '../../services/auth.service';
import { ReservationPolicyService } from '../../services/reservation-policy.service';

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

@Component({
  selector: 'app-reservations',
  templateUrl: './reservations.component.html',
  styleUrls: ['./reservations.component.css']
})
export class ReservationsComponent implements OnInit, OnDestroy {

  reservations: Reservation[] = [];
  stats: ReservationStats | null = null;
  loading = true;
  reservationToCancel: Reservation | null = null;
  message = '';
  errorMessage = false;

  readonly statusConfig = STATUS_CONFIG;
  private sub?: Subscription;

  constructor(
    private reservationService: ReservationService,
    private policy: ReservationPolicyService,
    private route: ActivatedRoute,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('creada') === '1') {
      this.showMessage('Reserva creada correctamente.');
    }
    const user = this.auth.getCurrentUser();
    if (!user) {
      this.loading = false;
      return;
    }
    this.sub = this.reservationService.listByUser(user.id)
      .subscribe(reservations => {
        this.reservations = [...reservations].sort((a, b) =>
          `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`)
        );
        this.stats = this.calculateStats(this.reservations);
        this.loading = false;
      });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get activeReservations(): Reservation[] {
    return this.reservations.filter(reservation => !this.isInHistory(reservation));
  }

  get history(): Reservation[] {
    return this.reservations.filter(reservation => this.isInHistory(reservation));
  }

  isInHistory(reservation: Reservation): boolean {
    if (reservation.status === ReservationStatus.Pending) { return false; }
    return this.reservationService.hasEnded(reservation);
  }

  statusClass(reservation: Reservation): string {
    return STATUS_CONFIG[reservation.status].cssClass;
  }

  statusLabel(reservation: Reservation): string {
    return STATUS_CONFIG[reservation.status].label;
  }

  removeFromHistory(reservation: Reservation): void {
    const user = this.auth.getCurrentUser();
    if (!user) { return; }
    this.reservationService.removeFromHistory(reservation.id, user.id).subscribe({
      next: () => this.showMessage('Reserva eliminada del historial.'),
      error: (error: Error) => this.showMessage(error.message, true)
    });
  }

  canManage(reservation: Reservation): boolean {
    return this.policy.evaluateModification(reservation).allowed;
  }

  blockReason(reservation: Reservation): string | undefined {
    return this.policy.evaluateModification(reservation).reason;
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
      .filter(r => !this.reservationService.hasEnded(r, now))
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
      const count = reservations.filter(r => r.status === status).length;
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
