import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { STATUS_CONFIG, ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { ReservationService } from '../../services/reservation.service';
import { AuthService } from '../../services/auth.service';
import { ReservationPolicyService } from '../../services/reservation-policy.service';

@Component({
  selector: 'app-reservation-detail',
  templateUrl: './reservation-detail.component.html',
  styleUrls: ['./reservation-detail.component.css']
})
export class ReservationDetailComponent implements OnInit, OnDestroy {

  reservation: Reservation | null = null;
  loading = true;
  now = new Date();
  readonly statusConfig = STATUS_CONFIG;
  private sub?: Subscription;
  private clock?: ReturnType<typeof setInterval>;

  constructor(
    private route: ActivatedRoute,
    private reservationService: ReservationService,
    private policy: ReservationPolicyService,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    this.clock = setInterval(() => this.now = new Date(), 30_000);
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading = false;
      return;
    }

    const user = this.auth.getCurrentUser();
    if (!user) {
      this.loading = false;
      return;
    }
    this.sub = this.reservationService.getOwn(id, user.id)
      .subscribe(reservation => {
        this.reservation = reservation ?? null;
        this.loading = false;
      });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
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

  get canModify(): boolean {
    return this.reservation
      ? this.policy.evaluateModification(this.reservation).allowed
      : false;
  }

  get blockReason(): string | undefined {
    return this.reservation
      ? this.policy.evaluateModification(this.reservation).reason
      : undefined;
  }
}
