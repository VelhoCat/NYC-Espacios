import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, take } from 'rxjs';

import { ReservationStatus } from '../../models/reservation-status';
import { UpdateReservationDto } from '../../models/update-reservation-dto';
import { TIME_SLOTS, Reservation } from '../../models/reservation';
import { ReservationService } from '../../services/reservation.service';
import { AuthService } from '../../services/auth.service';
import { ReservationPolicyService } from '../../services/reservation-policy.service';

@Component({
  selector: 'app-edit-reservation',
  templateUrl: './edit-reservation.component.html',
  styleUrls: ['./edit-reservation.component.css']
})
export class EditReservationComponent implements OnInit, OnDestroy {

  reservation: Reservation | null = null;
  allReservations: Reservation[] = [];
  date = '';
  startTime = '';
  endTime = '';
  loading = true;
  saving = false;
  loadError = '';
  errorMessage = '';
  blockReason = '';
  readonly startTimes = TIME_SLOTS.slice(0, -1);
  readonly today = this.localDate(new Date());

  private readonly subs = new Subscription();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private reservationService: ReservationService,
    private policy: ReservationPolicyService,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadError = 'No fue posible identificar la reserva.';
      this.loading = false;
      return;
    }

    this.subs.add(this.reservationService.list().subscribe(
      reservations => this.allReservations = reservations
    ));

    const user = this.auth.getCurrentUser();
    if (!user) {
      this.loadError = 'Debes iniciar sesión para modificar una reserva.';
      this.loading = false;
      return;
    }
    this.subs.add(
      this.reservationService.getOwn(id, user.id).pipe(take(1))
        .subscribe(reservation => {
          if (!reservation) {
            this.loadError = 'La reserva no existe o no pertenece al usuario actual.';
            this.loading = false;
            return;
          }

          this.reservation = reservation;
          this.date = reservation.date;
          this.startTime = reservation.startTime;
          this.endTime = reservation.endTime;
          const rule = this.policy.evaluateModification(reservation);
          this.blockReason = rule.allowed ? '' : (rule.reason ?? 'No se puede modificar.');
          this.loading = false;
        })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get endTimes(): string[] {
    return TIME_SLOTS.filter(hour => hour > this.startTime);
  }

  get hasOverlap(): boolean {
    if (!this.reservation || !this.date || !this.startTime || !this.endTime) {
      return false;
    }

    const sameSpaceAndDay = this.allReservations.filter(other =>
      other.spaceId === this.reservation!.spaceId &&
      other.date === this.date &&
      (other.status === ReservationStatus.Pending || other.status === ReservationStatus.Confirmed)
    );
    return this.reservationService.hasOverlap(
      sameSpaceAndDay,
      this.startTime,
      this.endTime,
      this.reservation.id
    );
  }

  get estimatedCost(): number | undefined {
    if (this.reservation?.hourlyRate === undefined || !this.startTime || !this.endTime) {
      return undefined;
    }
    const minutes = this.toMinutes(this.endTime) - this.toMinutes(this.startTime);
    return Math.max(0, minutes / 60) * this.reservation.hourlyRate;
  }

  onStartChange(): void {
    if (this.endTime && this.endTime <= this.startTime) {
      this.endTime = '';
    }
  }

  save(): void {
    if (!this.reservation) { return; }
    this.errorMessage = '';
    const user = this.auth.getCurrentUser();
    if (!user) {
      this.errorMessage = 'Debes iniciar sesión para modificar una reserva.';
      return;
    }

    if (!this.date || !this.startTime || !this.endTime) {
      this.errorMessage = 'Completa la fecha y el horario.';
      return;
    }
    if (this.hasOverlap) {
      this.errorMessage = 'El espacio ya está reservado en ese horario.';
      return;
    }

    const changes: UpdateReservationDto = {
      date: this.date,
      startTime: this.startTime,
      endTime: this.endTime
    };

    this.saving = true;
    this.reservationService.modify(this.reservation.id, user.id, changes)
      .subscribe({
        next: updated => {
          this.saving = false;
          this.router.navigate(['/reservas', updated.id]);
        },
        error: (error: Error) => {
          this.saving = false;
          this.errorMessage = error.message;
        }
      });
  }

  private toMinutes(hour: string): number {
    const [hours, minutes] = hour.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private localDate(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
