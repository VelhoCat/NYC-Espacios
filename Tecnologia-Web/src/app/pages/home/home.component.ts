import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { combineLatest, Subscription } from 'rxjs';

import { ReservationStatus } from '../../models/reservation-status';
import { Space } from '../../models/space.model';
import { Reservation } from '../../models/reservation';
import { SPACE_TYPES } from '../../models/space-type.enum';
import { PriceLevel, priceLevelFromRate } from '../../models/price-level.enum';
import { TimeBlock } from '../../components/weekly-schedule/weekly-schedule.component';
import { AuthService } from '../../services/auth.service';
import {
  MAX_HOURS_STANDARD, MIN_SPECIAL_REASON_LENGTH, ReservationService
} from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';

interface HomeEvent {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  spaceId: number;
  place: string;
}

/** Cada cuánto avanza solo el catálogo. */
const AUTO_ADVANCE_MS = 15_000;
/** Horas seguidas que permite una reserva especial (HU-17). */
const SPECIAL_MAX_HOURS = 8;
/** Cuántos espacios llevan la etiqueta «Popular». */
const POPULAR_COUNT = 3;
/** Espacio entre tarjetas del catálogo (igual al gap del CSS). */
const CARD_GAP = 20;
const MAX_EVENTS = 6;
const NO_TAGS: string[] = [];

/**
 * Apartado Espacios Públicos (/inicio): catálogo de espacios, reserva en línea
 * (normal o especial) y próximos eventos. La sub-barra lo une con Mis reservas y Mis reportes.
 */
@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit, OnDestroy {

  @ViewChild('track') private track?: ElementRef<HTMLDivElement>;

  spaces: Space[] = [];
  events: HomeEvent[] = [];

  // Filtros del catálogo
  readonly types = SPACE_TYPES;
  searchText = '';
  selectedType = '';
  onlyFree = false;

  // Reserva en línea
  selectedSpaceId: number | null = null;
  reservationStep: 1 | 2 = 1;
  selectedBlock: TimeBlock | null = null;
  special = false;
  specialReason = '';
  attendees = 0;
  purpose = '';
  sending = false;
  message = '';
  messageType: 'success' | 'error' = 'success';

  readonly standardHours = MAX_HOURS_STANDARD;
  readonly specialHours = SPECIAL_MAX_HOURS;
  readonly minReason = MIN_SPECIAL_REASON_LENGTH;

  // Avance automático: el catálogo se detiene según lo que hace el usuario
  hovering = false;
  focused = false;
  private lastTouch = 0;
  private timer?: ReturnType<typeof setInterval>;

  private tagsBySpace = new Map<number, string[]>();
  private readonly subs = new Subscription();

  constructor(
    private reservationService: ReservationService,
    private spaceService: SpaceService,
    private auth: AuthService
  ) { }

  ngOnInit(): void {
    this.subs.add(
      combineLatest([
        this.reservationService.list(),
        this.spaceService.list()
      ]).subscribe(([reservations, spaces]) => {
        this.spaces = spaces.filter(space => space.enabled !== false);
        this.tagsBySpace = this.buildTags(reservations, this.spaces);
        this.events = this.upcomingEvents(reservations, this.spaces);
        if (this.selectedSpaceId !== null && !this.selectedSpace) {
          this.closeSchedule();
        }
      })
    );
    this.startAutoAdvance();
  }

  ngOnDestroy(): void {
    this.stopAutoAdvance();
    this.subs.unsubscribe();
  }

  // ───── Catálogo ─────

  get filteredSpaces(): Space[] {
    const text = this.searchText.trim().toLowerCase();
    return this.spaces.filter(space =>
      (this.selectedType === '' || space.type === this.selectedType) &&
      (!this.onlyFree || priceLevelFromRate(space.hourlyRate) === PriceLevel.FREE) &&
      (text === '' ||
        space.name.toLowerCase().includes(text) ||
        space.district.toLowerCase().includes(text) ||
        (space.description ?? '').toLowerCase().includes(text))
    );
  }

  /** Etiquetas de la tarjeta (Popular, Gratis); siempre el mismo arreglo para cada espacio. */
  tagsFor(space: Space): string[] {
    return this.tagsBySpace.get(space.id) ?? NO_TAGS;
  }

  trackById(_index: number, space: Space): number {
    return space.id;
  }

  toggleOnlyFree(): void {
    this.onlyFree = !this.onlyFree;
    this.resetCatalog();
  }

  /** Al cambiar un filtro el catálogo vuelve al primer espacio. */
  resetCatalog(): void {
    this.track?.nativeElement.scrollTo({ left: 0 });
    this.startAutoAdvance();
  }

  /** Flechas del catálogo. */
  scrollCatalog(direction: -1 | 1): void {
    this.registerTouch();
    this.track?.nativeElement.scrollBy({ left: direction * this.cardStep(), behavior: 'smooth' });
  }

  // ───── Avance automático (setInterval que se pausa) ─────

  /**
   * El catálogo NO avanza mientras el mouse está encima, mientras el foco del teclado
   * está dentro, durante 15 s después de tocarlo o mientras hay un horario abierto.
   */
  get autoAdvancePaused(): boolean {
    return this.hovering ||
      this.focused ||
      this.selectedSpaceId !== null ||
      Date.now() - this.lastTouch < AUTO_ADVANCE_MS;
  }

  /** Avanza una tarjeta; al llegar al final vuelve al comienzo. Devuelve si se movió. */
  advanceCatalog(): boolean {
    const track = this.track?.nativeElement;
    if (!track || this.autoAdvancePaused || this.filteredSpaces.length < 2) {
      return false;
    }
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
    if (atEnd) {
      track.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      track.scrollBy({ left: this.cardStep(), behavior: 'smooth' });
    }
    return true;
  }

  registerTouch(): void {
    this.lastTouch = Date.now();
  }

  /** Cuando el usuario deja el catálogo, la cuenta de 15 s parte de nuevo. */
  leaveCatalog(reason: 'hover' | 'focus'): void {
    if (reason === 'hover') {
      this.hovering = false;
    } else {
      this.focused = false;
    }
    this.startAutoAdvance();
  }

  private startAutoAdvance(): void {
    this.stopAutoAdvance();
    this.timer = setInterval(() => this.advanceCatalog(), AUTO_ADVANCE_MS);
  }

  private stopAutoAdvance(): void {
    clearInterval(this.timer);
  }

  private cardStep(): number {
    const card = this.track?.nativeElement.firstElementChild as HTMLElement | null | undefined;
    return (card?.offsetWidth ?? 340) + CARD_GAP;
  }

  // ───── Reserva en línea ─────

  get selectedSpace(): Space | null {
    return this.spaces.find(space => space.id === this.selectedSpaceId) ?? null;
  }

  get maxBlocks(): number {
    return this.special ? SPECIAL_MAX_HOURS : MAX_HOURS_STANDARD;
  }

  get durationHours(): number {
    if (!this.selectedBlock) {
      return 0;
    }
    return Number(this.selectedBlock.endTime.slice(0, 2)) - Number(this.selectedBlock.startTime.slice(0, 2));
  }

  get estimatedCost(): number {
    return (this.selectedSpace?.hourlyRate ?? 0) * this.durationHours;
  }

  get specialReasonLength(): number {
    return this.specialReason.trim().length;
  }

  get attendeeRanges(): { label: string; value: number }[] {
    const capacity = this.selectedSpace?.capacity ?? 0;
    if (capacity < 1) {
      return [];
    }
    const ranges: { label: string; value: number }[] = [];
    let lower = 1;
    for (const limit of [50, 100, 200]) {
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

  /**
   * Respuesta al @Output de la tarjeta: el botón abre el horario del espacio
   * y, apretado otra vez, lo cierra.
   */
  toggleSpace(space: Space): void {
    if (this.selectedSpaceId === space.id) {
      this.closeSchedule();
    } else {
      this.openSpace(space.id);
    }
  }

  /** Abre el horario de un espacio (desde una tarjeta o desde Próximos eventos). */
  openSpace(spaceId: number): void {
    const space = this.spaces.find(item => item.id === spaceId);
    if (!space) {
      return;
    }
    this.selectedSpaceId = space.id;
    this.resetForm();
    this.special = false;
    this.message = '';
    window.setTimeout(() => {
      document.getElementById('reserva-en-linea')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  closeSchedule(): void {
    this.selectedSpaceId = null;
    this.resetForm();
    this.special = false;
    this.message = '';
    this.startAutoAdvance();
  }

  /** Cambia entre reserva normal (hasta 4 h) y especial (hasta 8 h): el horario se elige de nuevo. */
  setSpecial(special: boolean): void {
    if (special === this.special) {
      return;
    }
    this.special = special;
    this.selectedBlock = null;
    this.reservationStep = 1;
    this.message = '';
  }

  selectBlock(block: TimeBlock): void {
    this.selectedBlock = block;
    this.reservationStep = 2;
    this.message = '';
  }

  changeSchedule(): void {
    this.selectedBlock = null;
    this.reservationStep = 1;
  }

  selectAttendees(value: number): void {
    this.attendees = value;
  }

  submitReservation(): void {
    const space = this.selectedSpace;
    const block = this.selectedBlock;
    const user = this.auth.getCurrentUser();
    if (!space || !block || !user) {
      this.notify('Selecciona un espacio y un horario disponible.', 'error');
      return;
    }
    if (this.attendees < 1 || this.attendees > space.capacity) {
      this.notify('Selecciona el rango de asistentes.', 'error');
      return;
    }
    if (this.special && this.specialReasonLength < MIN_SPECIAL_REASON_LENGTH) {
      this.notify(`La justificación debe tener al menos ${MIN_SPECIAL_REASON_LENGTH} caracteres.`, 'error');
      return;
    }

    const special = this.special;
    this.sending = true;
    this.reservationService.create({
      spaceId: space.id,
      spaceName: space.name,
      date: block.date,
      startTime: block.startTime,
      endTime: block.endTime,
      attendees: this.attendees,
      purpose: this.purpose.trim() || undefined,
      hourlyRate: space.hourlyRate,
      special: special || undefined,
      specialReason: special ? this.specialReason.trim() : undefined
    }, user.id, space).subscribe({
      next: () => {
        this.sending = false;
        this.resetForm();
        this.notify(special
          ? 'Solicitud de reserva especial enviada. Administración revisará tu justificación.'
          : 'Solicitud enviada a administración. Te avisaremos en la campana cuando la revisen.', 'success');
      },
      error: (error: Error) => {
        this.sending = false;
        this.notify(error.message, 'error');
      }
    });
  }

  readableDate(date: string): string {
    return new Intl.DateTimeFormat('es', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(new Date(`${date}T12:00:00`));
  }

  shortMonth(date: string): string {
    return new Intl.DateTimeFormat('es', { month: 'short' }).format(new Date(`${date}T12:00:00`));
  }

  private resetForm(): void {
    this.reservationStep = 1;
    this.selectedBlock = null;
    this.attendees = 0;
    this.purpose = '';
    this.specialReason = '';
  }

  private notify(message: string, type: 'success' | 'error'): void {
    this.message = message;
    this.messageType = type;
  }

  /** Popular = de los más reservados (pendientes + confirmadas); Gratis = sin costo. */
  private buildTags(reservations: Reservation[], spaces: Space[]): Map<number, string[]> {
    const activeBySpace = new Map<number, number>();
    for (const reservation of reservations) {
      if (reservation.status === ReservationStatus.Pending || reservation.status === ReservationStatus.Confirmed) {
        activeBySpace.set(reservation.spaceId, (activeBySpace.get(reservation.spaceId) ?? 0) + 1);
      }
    }
    const popular = new Set(
      spaces
        .filter(space => (activeBySpace.get(space.id) ?? 0) > 0)
        .sort((a, b) => (activeBySpace.get(b.id) ?? 0) - (activeBySpace.get(a.id) ?? 0) || a.id - b.id)
        .slice(0, POPULAR_COUNT)
        .map(space => space.id)
    );

    const tags = new Map<number, string[]>();
    for (const space of spaces) {
      const list: string[] = [];
      if (popular.has(space.id)) {
        list.push('Popular');
      }
      if (priceLevelFromRate(space.hourlyRate) === PriceLevel.FREE) {
        list.push('Gratis');
      }
      tags.set(space.id, list.length > 0 ? list : NO_TAGS);
    }
    return tags;
  }

  /** Reservas confirmadas que todavía no terminan, como agenda de eventos. */
  private upcomingEvents(reservations: Reservation[], spaces: Space[]): HomeEvent[] {
    const now = new Date();
    const today = this.localDate(now);
    const currentTime = String(now.getHours()).padStart(2, '0') + ':' +
      String(now.getMinutes()).padStart(2, '0');
    const spacesById = new Map(spaces.map(space => [space.id, space]));

    return reservations
      .filter(reservation => reservation.status === ReservationStatus.Confirmed)
      .filter(reservation => reservation.date > today || (reservation.date === today && reservation.endTime > currentTime))
      .map(reservation => this.createEvent(reservation, spacesById.get(reservation.spaceId)))
      .filter((event): event is HomeEvent => event !== null)
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
      .slice(0, MAX_EVENTS);
  }

  private createEvent(reservation: Reservation, space?: Space): HomeEvent | null {
    if (!space) {
      return null;
    }
    return {
      title: reservation.purpose?.trim() || 'Actividad comunitaria en ' + space.name,
      date: reservation.date,
      startTime: reservation.startTime,
      endTime: reservation.endTime,
      spaceId: space.id,
      place: space.name + ' · ' + (space.address || space.district)
    };
  }

  private localDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }
}
