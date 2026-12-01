import { CommonModule } from '@angular/common';
import {
  Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges
} from '@angular/core';
import { Subscription } from 'rxjs';

import { Space } from '../../models/space.model';
import { ReservationStatus } from '../../models/reservation-status';
import { Reservation } from '../../models/reservation';
import { AuthService } from '../../services/auth.service';
import { ReservationService } from '../../services/reservation.service';
import { isWithinBookingHorizon, maximumBookingDateIso } from '../../services/reservation-policy.service';

/** Rango horario elegido en la grilla semanal (1 a 4 horas consecutivas). */
export interface TimeBlock {
  date: string;       // yyyy-mm-dd
  startTime: string;  // HH:00
  endTime: string;     // HH:00
}

interface BlockCell extends TimeBlock {
  busy: boolean;
  disabled: boolean;
}

interface ScheduleRow {
  hour: string;
  endTime: string;
  cells: BlockCell[];
}

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
const MONTH_NAMES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Máximo de bloques consecutivos por reserva normal (política municipal). */
const DEFAULT_MAX_BLOCKS = 4;

/** Separación mínima (horas) entre reservas propias del mismo espacio y día. */
const SEPARATION_HOURS = 4;

/**
 * Grilla de disponibilidad de lunes a viernes para un espacio.
 * Marca con ✕ los bloques con reservas vigentes.
 * En modo seleccionable permite elegir de 1 a 4 bloques CONSECUTIVOS del
 * mismo día (sin saltos) y emite el rango al confirmar; además deshabilita
 * los bloques a menos de 4 horas de las reservas propias del usuario.
 */
@Component({
  selector: 'app-weekly-schedule',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './weekly-schedule.component.html',
  styleUrls: ['./weekly-schedule.component.css']
})
export class WeeklyScheduleComponent implements OnInit, OnChanges, OnDestroy {

  @Input() space!: Space;
  @Input() selectable = false;
  /** Horas mínimas de anticipación: los bloques más cercanos se deshabilitan. */
  @Input() advanceHours = 0;
  /** Reserva que se está editando: no debe bloquear su propio horario. */
  @Input() excludedReservationId?: string;
  /** Bloques consecutivos permitidos: 4 en una reserva normal, 8 en una especial (HU-17). */
  @Input() maxBlocks = DEFAULT_MAX_BLOCKS;

  @Output() blockSelected = new EventEmitter<TimeBlock>();

  headers: { date: string; label: string }[] = [];
  rows: ScheduleRow[] = [];
  weekLabel = '';
  weekOffset = 0;

  /** Selección actual: día y horas consecutivas elegidas (ordenadas). */
  selectedDate: string | null = null;
  selectedHours: string[] = [];
  notice = '';

  private reservations: Reservation[] = [];
  private sub?: Subscription;

  constructor(
    private reservationService: ReservationService,
    private auth: AuthService
  ) { }

  ngOnInit(): void {
    this.sub = this.reservationService.list().subscribe(reservations => {
      this.reservations = reservations;
      this.buildWeek();
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Cambiar solo el máximo de bloques no borra la selección, salvo que ya lo supere.
    const onlyMaxChanged = Object.keys(changes).every(key => key === 'maxBlocks');
    if (!onlyMaxChanged || this.selectedHours.length > this.maxBlocks) {
      this.clearSelection();
    }
    this.buildWeek();
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  changeWeek(step: number): boolean {
    if (step > 0 && !this.canNextWeek) {
      return false;
    }
    this.weekOffset = Math.max(0, this.weekOffset + step);
    this.clearSelection();
    this.buildWeek();
    return true;
  }

  get canNextWeek(): boolean {
    if (!this.selectable) {
      return true;
    }
    const nextMonday = this.mondayOfWeek();
    nextMonday.setDate(nextMonday.getDate() + 7);
    return this.toIsoDate(nextMonday) <= maximumBookingDateIso();
  }

  // ───── Selección de bloques consecutivos ─────

  /**
   * Un clic agrega o quita bloques manteniendo SIEMPRE la continuidad:
   * - clic en un bloque suelto o de otro día: la selección parte de nuevo ahí;
   * - clic en el bloque anterior/siguiente al rango: lo extiende (máx. 4);
   * - clic en un extremo del rango: lo quita; en el medio: reinicia ahí.
   */
  pick(cell: BlockCell): boolean {
    if (!this.selectable || cell.busy || cell.disabled) {
      return false;
    }
    this.notice = '';

    // Otro día: la selección parte de nuevo en ese bloque.
    if (this.selectedDate !== cell.date) {
      this.selectedDate = cell.date;
      this.selectedHours = [cell.startTime];
      return true;
    }

    const hours = [...this.selectedHours];
    const index = hours.indexOf(cell.startTime);

    // Clic sobre un bloque ya elegido.
    if (index !== -1) {
      if (index === 0 || index === hours.length - 1) {
        hours.splice(index, 1);          // quitar un extremo mantiene la continuidad
        this.selectedHours = hours;
        if (hours.length === 0) {
          this.selectedDate = null;
        }
      } else {
        this.selectedHours = [cell.startTime];   // quitar el medio la rompería
      }
      return true;
    }

    const hour = Number(cell.startTime.split(':')[0]);
    const first = Number(hours[0].split(':')[0]);
    const last = Number(hours[hours.length - 1].split(':')[0]);

    if (hour === last + 1 || hour === first - 1) {
      if (hours.length >= this.maxBlocks) {
        this.notice = `Máximo ${this.maxBlocks} horas consecutivas por reserva.`;
        return false;
      }
      this.selectedHours = hour === last + 1
        ? [...hours, cell.startTime]
        : [cell.startTime, ...hours];
      return true;
    }

    // No es consecutivo (dejaría un salto): la selección parte de nuevo ahí.
    this.notice = 'Los bloques deben ser consecutivos; la selección partió de nuevo.';
    this.selectedHours = [cell.startTime];
    return true;
  }

  clearSelection(): boolean {
    this.selectedDate = null;
    this.selectedHours = [];
    this.notice = '';
    return true;
  }

  /** Emite el rango elegido como una sola reserva (inicio y fin). */
  confirmSelection(): boolean {
    if (this.selectedDate === null || this.selectedHours.length === 0) {
      return false;
    }
    const startTime = this.selectedHours[0];
    const endHour = Number(this.selectedHours[this.selectedHours.length - 1].split(':')[0]) + 1;

    this.blockSelected.emit({
      date: this.selectedDate,
      startTime,
      endTime: String(endHour).padStart(2, '0') + ':00'
    });
    return true;
  }

  isSelected(cell: BlockCell): boolean {
    return this.selectedDate === cell.date &&
      this.selectedHours.includes(cell.startTime);
  }

  get selectionSummary(): string {
    if (this.selectedHours.length === 0) {
      return '';
    }
    const start = this.selectedHours[0];
    const end = Number(this.selectedHours[this.selectedHours.length - 1].split(':')[0]) + 1;
    const n = this.selectedHours.length;
    return `${start} – ${String(end).padStart(2, '0')}:00 (${n} hora${n > 1 ? 's' : ''})`;
  }

  get selectedDateLabel(): string {
    return this.selectedDate === null
      ? ''
      : this.selectedDate.split('-').reverse().join('/');
  }

  // ───── Construcción de la grilla ─────

  private buildWeek(): boolean {
    if (!this.space) {
      return false;
    }

    const monday = this.mondayOfWeek();
    this.headers = DAY_NAMES.map((name, i) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      return { date: this.toIsoDate(day), label: `${name} ${day.getDate()}` };
    });

    this.rows = this.spaceHours().map(hour => ({
      hour,
      endTime: this.endOfHour(hour),
      cells: this.headers.map(c => this.createCell(c.date, hour))
    }));

    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);
    this.weekLabel =
      `${monday.getDate()} ${MONTH_NAMES[monday.getMonth()]} ${monday.getFullYear()} – ` +
      `${friday.getDate()} ${MONTH_NAMES[friday.getMonth()]} ${friday.getFullYear()}`;
    return true;
  }

  /** Lunes de la semana mostrada; los fines de semana saltan a la siguiente. */
  private mondayOfWeek(): Date {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    if (today.getDay() === 0 || today.getDay() === 6) {
      monday.setDate(monday.getDate() + 7);
    }

    monday.setDate(monday.getDate() + this.weekOffset * 7);
    return monday;
  }

  /** Bloques de una hora desde la apertura hasta la última hora de inicio permitida. */
  private spaceHours(): string[] {
    const opening = this.toMinutes(this.space.openingTime);
    const closing = this.toMinutes(this.space.closingTime);

    const hours: string[] = [];
    for (let start = Math.ceil(opening / 60) * 60; start <= closing; start += 60) {
      hours.push(this.formatTime(start));
    }
    return hours;
  }

  private endOfHour(startTime: string): string {
    return this.formatTime(this.toMinutes(startTime) + 60);
  }

  private formatTime(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }

  private createCell(date: string, startTime: string): BlockCell {
    const endTime = String(Number(startTime.split(':')[0]) + 1).padStart(2, '0') + ':00';

    const busy = this.reservations.some(reservation =>
      reservation.id !== this.excludedReservationId &&
      reservation.spaceId === this.space.id &&
      reservation.date === date &&
      this.isActive(reservation) &&
      startTime < reservation.endTime &&
      endTime > reservation.startTime
    );

    // HU-14: fuera de los días disponibles del espacio no se puede reservar.
    const weekDay = new Date(`${date}T12:00:00`).getDay();
    const openDays = this.space.availableDays ?? [1, 2, 3, 4, 5];
    const closed = !openDays.includes(weekDay);

    const start = new Date(`${date}T${startTime}:00`);
    const tooSoon =
      start.getTime() < Date.now() + this.advanceHours * 3_600_000;
    const outsideBookingWindow = this.selectable && !isWithinBookingHorizon(date);

    return {
      date, startTime, endTime, busy,
      disabled: this.space.enabled === false || closed || tooSoon || outsideBookingWindow ||
        (this.selectable && this.isNearOwnReservation(date, startTime, endTime))
    };
  }

  /**
   * Política municipal: entre reservas propias del mismo espacio y día
   * debe quedar una separación de al menos 4 horas.
   */
  private isNearOwnReservation(date: string, startTime: string, endTime: string): boolean {
    const user = this.auth.getCurrentUser();
    if (user === null) {
      return false;
    }

    const start = this.toMinutes(startTime);
    const end = this.toMinutes(endTime);
    const margin = SEPARATION_HOURS * 60;

    return this.reservations.some(reservation =>
      reservation.id !== this.excludedReservationId &&
      reservation.userId === user.id &&
      reservation.spaceId === this.space.id &&
      reservation.date === date &&
      this.isActive(reservation) &&
      start < this.toMinutes(reservation.endTime) + margin &&
      end > this.toMinutes(reservation.startTime) - margin
    );
  }

  private toMinutes(hour: string): number {
    const [hours, minutes] = hour.split(':').map(Number);
    return (hours * 60) + minutes;
  }

  private isActive(reservation: Reservation): boolean {
    return reservation.status === ReservationStatus.Pending ||
      reservation.status === ReservationStatus.Confirmed;
  }

  private toIsoDate(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
