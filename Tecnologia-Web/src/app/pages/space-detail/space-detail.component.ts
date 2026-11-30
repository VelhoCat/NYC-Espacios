import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { Space } from '../../models/space.model';
import { SPACE_TYPE_LABEL } from '../../models/space-type.enum';
import { SpaceService } from '../../services/space.service';
import { ReservationService } from '../../services/reservation.service';
import { AuthService } from '../../services/auth.service';
import { isWithinBookingHorizon } from '../../services/reservation-policy.service';
import { TimeBlock } from '../../components/weekly-schedule/weekly-schedule.component';

@Component({
  selector: 'app-space-detail',
  templateUrl: './space-detail.component.html',
  styleUrls: ['./space-detail.component.css']
})
export class SpaceDetailComponent implements OnInit, OnDestroy {

  space: Space | null = null;
  readonly typeLabel = SPACE_TYPE_LABEL;

  /** Flujo de reserva: 1 = elegir horario, 2 = completar la solicitud. */
  step: 1 | 2 = 1;
  /** Rango elegido en la grilla: de 1 a 4 horas consecutivas. */
  block: TimeBlock | null = null;

  /** Cota superior del rango de asistentes elegido (0 = sin elegir). */
  attendees: number = 0;
  purpose: string = '';
  sending: boolean = false;

  // --- Notificacion (Benjamin) ---
  message: string = '';
  messageType: 'exito' | 'error' | 'advertencia' = 'error';
  messageVisible: boolean = false;
  private messageTimeout: any;

  constructor(
    private route: ActivatedRoute,
    private spaceService: SpaceService,
    private reservationService: ReservationService,
    private auth: AuthService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.spaceService.getById(id, true).subscribe({
      next: space => {
        this.space = space;
        this.preloadBlockFromUrl();
      },
      error: (e: Error) => this.notify(e.message, 'error')
    });
  }

  /**
   * Enlace con horario precargado: si la URL trae ?fecha=...&hora=...&horas=...,
   * el bloque llega preseleccionado y se salta directo al paso 2.
   */
  private preloadBlockFromUrl(): boolean {
    const date = this.route.snapshot.queryParamMap.get('fecha');
    const hour = this.route.snapshot.queryParamMap.get('hora');
    if (!date || !hour) {
      return false;
    }
    // URL mal armada: se ignora y el usuario se queda en el paso 1 (grilla).
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return false;
    }

    const hoursParam = Number(this.route.snapshot.queryParamMap.get('horas') ?? 1);
    const validStart = /^(?:[01]\d|2[0-3]):00$/.test(hour);
    if (!validStart || !Number.isInteger(hoursParam) || hoursParam < 1 || hoursParam > 4) {
      this.notify('El horario del enlace no es válido. Elige un bloque disponible.', 'advertencia');
      return false;
    }

    const startHour = Number(hour.slice(0, 2));
    const endHourNumber = startHour + hoursParam;
    const endTime = String(endHourNumber).padStart(2, '0') + ':00';
    const dateObj = new Date(`${date}T12:00:00`);
    const isValidDate = !Number.isNaN(dateObj.getTime()) && dateObj.toISOString().slice(0, 10) === date;
    const weekDay = dateObj.getDay() || 7;
    const availableDays = this.space?.availableDays ?? [1, 2, 3, 4, 5];
    const opening = Number(this.space?.openingTime.slice(0, 2));
    const closing = Number(this.space?.closingTime.slice(0, 2));
    const validForSpace = isValidDate && isWithinBookingHorizon(date) && availableDays.includes(weekDay) &&
      startHour >= opening && startHour <= closing && endHourNumber <= closing + 1 && endHourNumber <= 24 &&
      new Date(`${date}T${hour}:00`).getTime() >= Date.now() + 24 * 3_600_000;

    const user = this.auth.getCurrentUser();
    const conflict = user && this.reservationService.validateAvailability(
      this.space!.id, date, hour, endTime, user.id
    );
    if (!validForSpace || conflict) {
      this.notify(
        conflict ?? 'Ese horario no está disponible. Elige un bloque libre dentro del horario del espacio.',
        'advertencia'
      );
      return false;
    }

    this.block = { date, startTime: hour, endTime };
    this.step = 2;
    return true;
  }

  ngOnDestroy(): void {
    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
    }
  }

  /** Las reglas se guardan como texto con saltos de linea; aqui se listan. */
  get rulesList(): string[] {
    if (!this.space || !this.space.rules) {
      return [];
    }
    return this.space.rules.split('\n').filter(r => r.trim() !== '');
  }

  /** Paso 1 → 2: rango confirmado en la grilla semanal (1 a 4 horas seguidas). */
  selectBlock(block: TimeBlock): boolean {
    this.block = block;
    this.step = 2;
    return true;
  }

  changeSchedule(): boolean {
    this.step = 1;
    return true;
  }

  /** Horas que dura el rango elegido. */
  get durationHours(): number {
    if (!this.block) {
      return 0;
    }
    return Number(this.block.endTime.split(':')[0]) -
      Number(this.block.startTime.split(':')[0]);
  }

  get estimatedCost(): number {
    return (this.space?.hourlyRate ?? 0) * this.durationHours;
  }

  /**
   * Rangos de asistentes (los mismos del filtro de capacidad),
   * recortados a la capacidad máxima del espacio.
   */
  get attendeeRanges(): { label: string; value: number }[] {
    const capacity = this.space?.capacity ?? 0;
    if (capacity < 1) {
      return [];
    }

    const limits = [50, 100, 200];
    const ranges: { label: string; value: number }[] = [];
    let lower = 1;

    for (const limit of limits) {
      if (capacity <= limit) {
        ranges.push({ label: `${lower}–${capacity}`, value: capacity });
        return ranges;
      }
      ranges.push({ label: `${lower}–${limit}`, value: limit });
      lower = limit + 1;
    }

    ranges.push({ label: `${lower}–${capacity}`, value: capacity });
    return ranges;
  }

  selectAttendees(value: number): boolean {
    this.attendees = value;
    return true;
  }

  readableDate(date: string): string {
    return date.split('-').reverse().join('/');
  }

  submitReservation(): boolean {
    if (!this.space || !this.block) {
      return false;
    }
    if (this.attendees < 1 || this.attendees > this.space.capacity) {
      this.notify('Selecciona el rango de asistentes.', 'advertencia');
      return false;
    }

    const user = this.auth.getCurrentUser();
    if (user === null) {
      this.notify('Debes iniciar sesión para reservar.', 'error');
      return false;
    }

    this.sending = true;
    this.reservationService.create({
      spaceId: this.space.id,
      spaceName: this.space.name,
      date: this.block.date,
      startTime: this.block.startTime,
      endTime: this.block.endTime,
      attendees: this.attendees,
      purpose: this.purpose.trim() || undefined,
      hourlyRate: this.space.hourlyRate
    }, user.id, this.space).subscribe({
      next: () => {
        this.sending = false;
        this.step = 1;
        this.block = null;
        this.purpose = '';
        this.attendees = 0;
        this.notify(
          'Solicitud enviada. Cuando la municipalidad la apruebe, el comprobante quedará en tu perfil.',
          'exito'
        );
      },
      error: (e: Error) => {
        this.sending = false;
        this.notify(e.message, 'error');
      }
    });
    return true;
  }

  private notify(
    text: string,
    type: 'exito' | 'error' | 'advertencia' = 'error'
  ): boolean {
    this.message = text;
    this.messageType = type;
    this.messageVisible = true;

    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
    }

    this.messageTimeout = setTimeout(() => {
      this.messageVisible = false;
    }, 6000);
    return true;
  }

  closeMessage(): boolean {
    this.messageVisible = false;
    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
    }
    return true;
  }
}
