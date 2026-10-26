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
  readonly statusConfig = STATUS_CONFIG;

  private subscription?: Subscription;

  constructor(private reservationService: ReservationService) { }

  ngOnInit(): void {
    this.subscription = this.reservationService.list()
      .subscribe(reservations => this.reservations = reservations);
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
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

  reject(reservation: Reservation): void {
    this.reservationService.reject(reservation.id, 'No cumple los requisitos municipales.').subscribe({
      next: rejected => this.message = `Reserva de ${rejected.spaceName} rechazada.`,
      error: (error: Error) => this.message = error.message
    });
  }
}
