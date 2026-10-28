import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, Subscription } from 'rxjs';

import { ReservationStatus } from '../../models/reservation-status';
import { Space } from '../../models/space.model';
import { Reservation } from '../../models/reservation';
import { SPACE_TYPE_LABEL } from '../../models/space-type.enum';
import { PriceLevel, priceLevelFromRate } from '../../models/price-level.enum';
import { TimeBlock } from '../../components/weekly-schedule/weekly-schedule.component';
import { AuthService } from '../../services/auth.service';
import { ReservationService } from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';

/** Lámina del carrusel: uno de los espacios más reservados. */
interface PopularSlide {
  spaceId: number;
  name: string;
  description: string;
  photoUrl: string;
  district: string;
  activeReservations: number;
}

/** Pestañas de Espacios Públicos dentro de Inicio. */
export type HomeTab = 'espacios' | 'reservas';

interface HomeEvent {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  spaceId: number;
  place: string;
}

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit, OnDestroy {
  /** Cuántos espacios populares se muestran en el carrusel. */
  static readonly POPULAR_COUNT = 3;
  static readonly DEFAULT_PHOTO = 'assets/space-default.svg';

  slides: PopularSlide[] = [];
  spaces: Space[] = [];
  activeSlide = 0;
  events: HomeEvent[] = [];
  selectedSpaceId: number | null = null;
  reservationStep: 1 | 2 = 1;
  selectedBlock: TimeBlock | null = null;
  attendees = 0;
  purpose = '';
  sending = false;
  message = '';
  messageType: 'success' | 'error' = 'success';

  readonly typeLabel = SPACE_TYPE_LABEL;

  /** Pestaña visible; se guarda en la URL (?seccion=reservas) para que funcione "atrás" y los enlaces. */
  activeTab: HomeTab = 'espacios';
  /** Solo se anima el deslizamiento después del primer cambio (no al cargar la página). */
  tabChanged = false;

  private readonly subs = new Subscription();
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private reservationService: ReservationService,
    private spaceService: SpaceService,
    private auth: AuthService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  get isAdmin(): boolean {
    return this.auth.isAdmin();
  }

  get selectedSpace(): Space | null {
    return this.spaces.find(space => space.id === this.selectedSpaceId) ?? null;
  }

  get durationHours(): number {
    if (!this.selectedBlock) { return 0; }
    return Number(this.selectedBlock.endTime.slice(0, 2)) - Number(this.selectedBlock.startTime.slice(0, 2));
  }

  get estimatedCost(): number {
    return (this.selectedSpace?.hourlyRate ?? 0) * this.durationHours;
  }

  get attendeeRanges(): { label: string; value: number }[] {
    const capacity = this.selectedSpace?.capacity ?? 0;
    if (capacity < 1) { return []; }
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

  priceLevelLabel(space: Space): string {
    const level = priceLevelFromRate(space.hourlyRate);
    if (level === PriceLevel.FREE) { return 'Gratis'; }
    if (level === PriceLevel.LOW) { return 'Bajo'; }
    if (level === PriceLevel.MEDIUM) { return 'Medio'; }
    return 'Alto';
  }

  scrollSpaces(direction: -1 | 1): void {
    const track = document.getElementById('espacios-inicio');
    track?.scrollBy({ left: direction * 390, behavior: 'smooth' });
  }

  ngOnInit(): void {
    this.subs.add(
      combineLatest([
        this.reservationService.list(),
        this.spaceService.list()
      ]).subscribe(([reservations, spaces]) => {
        this.spaces = spaces.filter(space => space.enabled !== false);
        this.events = this.upcomingEvents(reservations, this.spaces);
        this.slides = this.popularSpaces(reservations, spaces);
        this.activeSlide = Math.min(this.activeSlide, Math.max(this.slides.length - 1, 0));
      })
    );
    this.subs.add(
      this.route.queryParamMap.subscribe(params => {
        const tab: HomeTab = params.get('seccion') === 'reservas' && !this.isAdmin ? 'reservas' : 'espacios';
        if (tab !== this.activeTab) {
          this.tabChanged = true;
          this.activeTab = tab;
        }
        if (params.has('seccion')) {
          this.scrollToTabs();
        }
      })
    );
    this.resumeCarousel();
  }

  /** Cambia de pestaña (Espacios públicos / Mis reservas) sin salir de Inicio. */
  showTab(tab: HomeTab): void {
    if (tab === this.activeTab) {
      return;
    }
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { seccion: tab }
    });
  }

  /** Accesos de "¿Cómo hago para…?": abre la pestaña y baja hasta ella. */
  goToTab(tab: HomeTab): void {
    if (tab === this.activeTab) {
      this.scrollToTabs();
    } else {
      this.showTab(tab);
    }
  }

  private scrollToTabs(): void {
    window.setTimeout(() => {
      document.getElementById('secciones-espacios')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  ngOnDestroy(): void {
    this.pauseCarousel();
    this.subs.unsubscribe();
  }

  pauseCarousel(): void {
    clearInterval(this.timer);
  }

  resumeCarousel(): void {
    this.pauseCarousel();
    this.timer = setInterval(() => {
      if (this.slides.length > 1) {
        this.activeSlide = (this.activeSlide + 1) % this.slides.length;
      }
    }, 6000);
  }

  showPreviousSlide(): void {
    this.showSlide(this.activeSlide - 1);
  }

  showNextSlide(): void {
    this.showSlide(this.activeSlide + 1);
  }

  showSlide(index: number): void {
    if (this.slides.length === 0) {
      return;
    }
    this.activeSlide = (index + this.slides.length) % this.slides.length;
    this.resumeCarousel();
  }

  selectSpace(space: Space | number): void {
    const selected = typeof space === 'number'
      ? this.spaces.find(item => item.id === space)
      : space;
    if (!selected || selected.enabled === false || this.isAdmin) { return; }

    this.selectedSpaceId = selected.id;
    this.reservationStep = 1;
    this.selectedBlock = null;
    this.attendees = 0;
    this.purpose = '';
    this.message = '';
    window.setTimeout(() => {
      document.getElementById('reserva-en-linea')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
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

    this.sending = true;
    this.reservationService.create({
      spaceId: space.id,
      spaceName: space.name,
      date: block.date,
      startTime: block.startTime,
      endTime: block.endTime,
      attendees: this.attendees,
      purpose: this.purpose.trim() || undefined,
      hourlyRate: space.hourlyRate
    }, user.id, space).subscribe({
      next: () => {
        this.sending = false;
        this.reservationStep = 1;
        this.selectedBlock = null;
        this.attendees = 0;
        this.purpose = '';
        this.notify('Solicitud enviada a administración.', 'success');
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

  private notify(message: string, type: 'success' | 'error'): void {
    this.message = message;
    this.messageType = type;
  }

  /** Si la foto externa no carga, se usa la imagen por defecto. */
  usePhotoFallback(slide: PopularSlide): void {
    slide.photoUrl = HomeComponent.DEFAULT_PHOTO;
  }

  useSpacePhotoFallback(space: Space): void {
    space.photoUrl = HomeComponent.DEFAULT_PHOTO;
  }

  shortMonth(date: string): string {
    return new Intl.DateTimeFormat('es', { month: 'short' }).format(new Date(date + 'T12:00:00'));
  }

  /**
   * Espacios habilitados ordenados por reservas activas (pendientes + confirmadas).
   * En empate gana el más antiguo (id menor), así el orden es estable.
   */
  private popularSpaces(reservations: Reservation[], spaces: Space[]): PopularSlide[] {
    const activeBySpace = new Map<number, number>();
    for (const reservation of reservations) {
      if (reservation.status === ReservationStatus.Pending || reservation.status === ReservationStatus.Confirmed) {
        activeBySpace.set(reservation.spaceId, (activeBySpace.get(reservation.spaceId) ?? 0) + 1);
      }
    }

    return spaces
      .filter(space => space.enabled !== false)
      .map(space => ({
        spaceId: space.id,
        name: space.name,
        description: space.description ?? '',
        photoUrl: space.photoUrl || HomeComponent.DEFAULT_PHOTO,
        district: space.district,
        activeReservations: activeBySpace.get(space.id) ?? 0
      }))
      .sort((a, b) => b.activeReservations - a.activeReservations || a.spaceId - b.spaceId)
      .slice(0, HomeComponent.POPULAR_COUNT);
  }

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
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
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

