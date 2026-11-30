import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { ReservationService } from '../../services/reservation.service';
import { displayStatus } from '../../services/reservation-time';

/**
 * Solicitudes de reserva (HU-08) y reservas especiales (HU-18).
 * Rechazar exige un motivo, que le llega al ciudadano en su aviso.
 * Aprobar se bloquea si la solicitud venció o el espacio cambió y ya no calza (caso de Sergio).
 */
@Component({
  selector: 'app-admin',
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit, OnDestroy {

  reservations: Reservation[] = [];
  message = '';
  isError = false;
  now = new Date();
  /** Solicitud que se está rechazando (muestra el campo de motivo). */
  rejectingId: string | null = null;
  rejectNote = '';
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
    return displayStatus(reservation, this.now);
  }

  get pending(): Reservation[] {
    return this.reservations
      .filter(reservation => reservation.status === ReservationStatus.Pending)
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  }

  get pendingSpecial(): Reservation[] {
    return this.pending.filter(reservation => reservation.special);
  }

  get pendingStandard(): Reservation[] {
    return this.pending.filter(reservation => !reservation.special);
  }

  get resolved(): Reservation[] {
    return this.reservations.filter(reservation => reservation.status !== ReservationStatus.Pending);
  }

  /** Motivo por el que no se puede aprobar (o null si se puede). */
  approvalProblem(reservation: Reservation): string | null {
    return this.reservationService.approvalProblem(reservation, this.now);
  }

  /** Aprueba la solicitud. Devuelve false si no se puede aprobar. */
  approve(reservation: Reservation): boolean {
    const problem = this.approvalProblem(reservation);
    if (problem) {
      return this.show(problem, true);
    }
    this.reservationService.approve(reservation.id).subscribe({
      next: approved => this.show(`Reserva de ${approved.spaceName} aprobada. Se avisó al ciudadano.`),
      error: (error: Error) => this.show(error.message, true)
    });
    return true;
  }

  startReject(reservation: Reservation): string {
    this.rejectingId = reservation.id;
    this.rejectNote = this.approvalProblem(reservation) ?? '';
    return reservation.id;
  }

  cancelReject(): boolean {
    this.rejectingId = null;
    this.rejectNote = '';
    return true;
  }

  /** Rechaza con el motivo escrito. Devuelve false si falta el motivo. */
  confirmReject(reservation: Reservation): boolean {
    if (!this.rejectNote.trim()) {
      return this.show('Escribe el motivo del rechazo: el ciudadano lo verá en su aviso.', true);
    }
    this.reservationService.reject(reservation.id, this.rejectNote).subscribe({
      next: rejected => {
        this.cancelReject();
        this.show(`Reserva de ${rejected.spaceName} rechazada. Se avisó al ciudadano.`);
      },
      error: (error: Error) => this.show(error.message, true)
    });
    return true;
  }

  byId(index: number, reservation: Reservation): string {
    return reservation.id;
  }

  private show(text: string, isError = false): boolean {
    this.message = text;
    this.isError = isError;
    return !isError;
  }
}
