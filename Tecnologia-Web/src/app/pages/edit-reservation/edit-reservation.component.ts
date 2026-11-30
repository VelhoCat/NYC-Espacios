import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, take } from 'rxjs';

import { ReservationStatus } from '../../models/reservation-status';
import { UpdateReservationDto } from '../../models/update-reservation-dto';
import { Reservation } from '../../models/reservation';
import { Space } from '../../models/space.model';
import { ReservationService } from '../../services/reservation.service';
import { AuthService } from '../../services/auth.service';
import { ReservationPolicyService } from '../../services/reservation-policy.service';
import { SpaceService } from '../../services/space.service';
import { TimeBlock } from '../../components/weekly-schedule/weekly-schedule.component';

@Component({
  selector: 'app-edit-reservation',
  templateUrl: './edit-reservation.component.html',
  styleUrls: ['./edit-reservation.component.css']
})
export class EditReservationComponent implements OnInit, OnDestroy {

  reservation: Reservation | null = null;
  allReservations: Reservation[] = [];
  spaces: Space[] = [];
  selectedSpaceId: number | null = null;
  selectedBlock: TimeBlock | null = null;
  loading = true;
  saving = false;
  loadError = '';
  errorMessage = '';
  blockReason = '';
  private readonly subs = new Subscription();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private reservationService: ReservationService,
    private policy: ReservationPolicyService,
    private auth: AuthService,
    private spaceService: SpaceService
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
    this.subs.add(this.spaceService.list().subscribe(spaces => this.spaces = spaces));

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
          this.selectedSpaceId = reservation.spaceId;
          const rule = this.policy.evaluateModification(reservation);
          this.blockReason = rule.allowed ? '' : (rule.reason ?? 'No se puede modificar.');
          this.loading = false;
        })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get selectedSpace(): Space | null {
    return this.spaces.find(space => space.id === this.selectedSpaceId) ?? null;
  }

  get availableSpaces(): Space[] {
    return this.spaces.filter(space => space.enabled !== false || space.id === this.reservation?.spaceId);
  }

  onSpaceChange(): boolean {
    this.selectedBlock = null;
    this.errorMessage = '';
    return true;
  }

  selectBlock(block: TimeBlock): boolean {
    this.selectedBlock = block;
    this.errorMessage = '';
    return true;
  }

  get hasOverlap(): boolean {
    if (!this.reservation || !this.selectedSpace || !this.selectedBlock) {
      return false;
    }

    const sameSpaceAndDay = this.allReservations.filter(other =>
      other.spaceId === this.selectedSpace!.id &&
      other.date === this.selectedBlock!.date &&
      (other.status === ReservationStatus.Pending || other.status === ReservationStatus.Confirmed)
    );
    return this.reservationService.hasOverlap(
      sameSpaceAndDay,
      this.selectedBlock.startTime,
      this.selectedBlock.endTime,
      this.reservation.id
    );
  }

  get estimatedCost(): number | undefined {
    if (!this.selectedSpace || !this.selectedBlock) {
      return undefined;
    }
    const minutes = this.toMinutes(this.selectedBlock.endTime) - this.toMinutes(this.selectedBlock.startTime);
    return Math.max(0, minutes / 60) * this.selectedSpace.hourlyRate;
  }

  readableDate(value: string): string {
    return new Intl.DateTimeFormat('es', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(new Date(`${value}T12:00:00`));
  }

  save(): boolean {
    if (!this.reservation || !this.selectedSpace || !this.selectedBlock) { return false; }
    this.errorMessage = '';
    const user = this.auth.getCurrentUser();
    if (!user) {
      this.errorMessage = 'Debes iniciar sesión para modificar una reserva.';
      return false;
    }

    if (this.hasOverlap) {
      this.errorMessage = 'El espacio ya está reservado en ese horario.';
      return false;
    }

    const changes: UpdateReservationDto = {
      spaceId: this.selectedSpace.id,
      date: this.selectedBlock.date,
      startTime: this.selectedBlock.startTime,
      endTime: this.selectedBlock.endTime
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
    return true;
  }

  private toMinutes(hour: string): number {
    const [hours, minutes] = hour.split(':').map(Number);
    return hours * 60 + minutes;
  }
}
