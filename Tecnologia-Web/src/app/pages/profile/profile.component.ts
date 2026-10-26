import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG } from '../../models/reservation-status';
import { CitizenReport } from '../../models/citizen-report';
import { Reservation } from '../../models/reservation';
import { User } from '../../models/user';
import { AuthService } from '../../services/auth.service';
import { ReservationService } from '../../services/reservation.service';
import { CitizenReportService } from '../../services/citizen-report.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit, OnDestroy {
  user: User | null = null;
  name = '';
  newPassword = '';
  reservations: Reservation[] = [];
  reports: CitizenReport[] = [];
  selectedReservationId = '';
  subject = '';
  description = '';
  message = '';
  error = '';

  readonly statusConfig = STATUS_CONFIG;
  private readonly subs: Subscription[] = [];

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

  constructor(
    public auth: AuthService,
    private reservationService: ReservationService,
    private reportsService: CitizenReportService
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
    this.subs.push(
      this.reservationService.listByUser(this.user.id).subscribe(reservations => {
        this.reservations = [...reservations].sort((a, b) =>
          `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`)
        );
        if (!this.reservations.some(reservation => reservation.id === this.selectedReservationId)) {
          this.selectedReservationId = this.reservations[0]?.id ?? '';
        }
      }),
      this.reportsService.list().subscribe(reports => {
        this.reports = reports.filter(report => report.userId === this.user?.id);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(sub => sub.unsubscribe());
  }

  saveProfile(): void {
    this.message = '';
    this.error = '';
    if (!this.user || !this.name.trim()) {
      this.error = 'Ingresa un nombre para guardar los cambios.';
      return;
    }

    try {
      const updated = this.auth.updateProfile(this.name, this.newPassword);
      if (!updated) {
        this.error = 'No se pudo actualizar el perfil.';
        return;
      }
      this.user = updated;
      this.name = updated.name;
      this.newPassword = '';
      this.message = 'Tus datos se actualizaron correctamente.';
    } catch (error) {
      this.error = error instanceof Error
        ? `No se pudo guardar el perfil: ${error.message}`
        : 'No se pudo guardar el perfil.';
    }
  }

  sendReport(): void {
    this.message = '';
    this.error = '';
    if (!this.user) {
      this.error = 'No se pudo identificar tu sesión.';
      return;
    }
    const reservation = this.reservations.find(item => item.id === this.selectedReservationId);
    if (!reservation) {
      this.error = 'Selecciona una de tus reservas.';
      return;
    }

    try {
      this.reportsService.create(reservation, this.user, this.subject, this.description);
      this.subject = '';
      this.description = '';
      this.message = 'Tu reporte fue enviado a administración.';
    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'No se pudo enviar el reporte.';
    }
  }

  readableDate(date: string): string {
    return date.split('-').reverse().join('/');
  }
}
