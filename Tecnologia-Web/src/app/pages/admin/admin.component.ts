import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { ReservationService } from '../../services/reservation.service';

@Component({
  selector: 'app-admin',
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit, OnDestroy {

  reservations: Reservation[] = [];
  message = '';
  now = new Date();
  rejectingId: string | null = null;
  rejectNote = '';
  rejectError = '';
  readonly statusConfig = STATUS_CONFIG;

  private subscription?: Subscription;
  private clock?: ReturnType<typeof setInterval>;

  constructor(private reservationService: ReservationService) { }

  ngOnInit(): void {
    this.clock = setInterval(() => this.now = new Date(), 30_000);
    this.subscription = this.reservationService.list()
      .subscribe(reservations => this.reservations = reservations);
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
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

  get pending(): Reservation[] {
    return this.reservations.filter(reservation => reservation.status === ReservationStatus.Pending);
  }

  get resolved(): Reservation[] {
    return this.reservations.filter(reservation => reservation.status !== ReservationStatus.Pending);
  }

  approve(reservation: Reservation): void {
    this.reservationService.approve(reservation.id).subscribe({
      next: approved => this.message = `Reserva de ${approved.spaceName} aprobada.`,
      error: (error: Error) => this.message = error.message
    });
  }

  startReject(reservation: Reservation): string {
    this.rejectingId = reservation.id;
    this.rejectNote = '';
    this.rejectError = '';
    return reservation.id;
  }

  cancelReject(): boolean {
    this.rejectingId = null;
    this.rejectNote = '';
    this.rejectError = '';
    return true;
  }

  confirmReject(reservation: Reservation): boolean {
    if (!this.rejectNote.trim()) {
      this.rejectError = 'Escribe el motivo del rechazo: el ciudadano lo verá en su aviso.';
      return false;
    }
    this.rejectError = '';
    this.reservationService.reject(reservation.id, this.rejectNote.trim()).subscribe({
      next: rejected => {
        this.cancelReject();
        this.message = `Reserva de ${rejected.spaceName} rechazada. Se avisó al ciudadano.`;
      },
      error: (error: Error) => {
        this.rejectError = error.message;
        this.message = error.message;
      }
    });
    return true;
  }
}
