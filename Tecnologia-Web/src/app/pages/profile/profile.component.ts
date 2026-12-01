import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { ReservationStatus, STATUS_CONFIG } from '../../models/reservation-status';
import { CitizenReport, CitizenReportStatus } from '../../models/citizen-report';
import { Reservation } from '../../models/reservation';
import { User } from '../../models/user';
import { AuthService } from '../../services/auth.service';
import { CitizenReportService } from '../../services/citizen-report.service';
import { ReservationService } from '../../services/reservation.service';

/** Etiqueta visible del estado de un reporte ciudadano. */
const REPORT_STATUS_LABEL: Record<CitizenReportStatus, string> = {
  pending: 'En revisión',
  accepted: 'Aceptado',
  rejected: 'Rechazado'
};

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit, OnDestroy {
  user: User | null = null;
  name = '';
  newPassword = '';
  message = '';
  error = '';

  /** Reservas y reportes del usuario, para tenerlos a mano desde el perfil. */
  reservations: Reservation[] = [];
  reports: CitizenReport[] = [];

  readonly statusConfig = STATUS_CONFIG;
  readonly reportStatusLabel = REPORT_STATUS_LABEL;
  private readonly subs = new Subscription();

  get nameInitials(): string {
    return this.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(name => name.charAt(0))
      .join('')
      .toUpperCase() || 'U';
  }

  get confirmedCount(): number {
    return this.reservations.filter(r =>
      r.status === ReservationStatus.Confirmed || r.status === ReservationStatus.InUse).length;
  }

  get pendingCount(): number {
    return this.reservations.filter(r => r.status === ReservationStatus.Pending).length;
  }

  constructor(
    public auth: AuthService,
    private reservationService: ReservationService,
    private reportService: CitizenReportService
  ) {}

  ngOnInit(): void {
    this.user = this.auth.getCurrentUser();
    if (!this.user) {
      return;
    }
    this.name = this.user.name;
    if (this.auth.isAdmin()) {
      return;
    }

    const userId = this.user.id;
    this.subs.add(this.reservationService.listByUser(userId).subscribe(reservations => {
      this.reservations = [...reservations].sort((a, b) =>
        `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`));
    }));
    // Mismos reportes que "Mis reportes": sin los eliminados ni los resueltos antiguos
    this.subs.add(this.reportService.listForUser(userId).subscribe(reports => this.reports = reports));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  /** Guarda nombre y contraseña. Devuelve si se guardó. */
  saveProfile(): boolean {
    this.message = '';
    this.error = '';
    if (!this.user || !this.name.trim()) {
      this.error = 'Ingresa un nombre para guardar los cambios.';
      return false;
    }
    const passwordProblem = this.newPassword ? this.auth.passwordProblem(this.newPassword) : null;
    if (passwordProblem) {
      this.error = passwordProblem;
      return false;
    }

    try {
      const updated = this.auth.updateProfile(this.name, this.newPassword);
      if (!updated) {
        this.error = 'No se pudo actualizar el perfil.';
        return false;
      }
      this.user = updated;
      this.name = updated.name;
      this.newPassword = '';
      this.message = 'Tus datos se actualizaron correctamente.';
      return true;
    } catch (error) {
      this.error = error instanceof Error
        ? `No se pudo guardar el perfil: ${error.message}`
        : 'No se pudo guardar el perfil.';
      return false;
    }
  }

  /** 2026-10-29 → 29/10/2026 */
  readableDate(date: string): string {
    return date.split('-').reverse().join('/');
  }
}
