import { Component, OnDestroy, OnInit } from '@angular/core';
import { combineLatest, Subscription } from 'rxjs';

import { ReservationStatus } from '../../models/reservation-status';
import { Space } from '../../models/space.model';
import { Reservation } from '../../models/reservation';
import { AuthService } from '../../services/auth.service';
import { ReservationService } from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';

interface MunicipalService {
  name: string;
  description: string;
  /** null = servicio aún no disponible (se muestra deshabilitado). */
  route: string | null;
  queryParams?: Record<string, string>;
  linkText?: string;
}

/** Lámina del carrusel: uno de los espacios más reservados. */
interface PopularSlide {
  spaceId: number;
  name: string;
  description: string;
  photoUrl: string;
  district: string;
  activeReservations: number;
}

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
  activeSlide = 0;
  events: HomeEvent[] = [];

  readonly services: MunicipalService[] = [
    {
      name: 'Espacios Públicos',
      description: 'Reserva canchas, salones comunitarios, plazas y otros espacios de la ciudad.',
      route: '/espacios',
      queryParams: { precio: 'gratuito' },
      linkText: 'Ver espacios gratuitos'
    },
    {
      name: 'Permisos y patentes',
      description: 'Solicita y renueva permisos y patentes municipales.',
      route: null
    },
    {
      name: 'Pagos municipales',
      description: 'Paga contribuciones y otros derechos municipales.',
      route: null
    },
    {
      name: 'Reclamos',
      description: 'Reporta problemas de tu barrio y consulta su estado.',
      route: null
    },
    {
      name: 'Biblioteca y cultura',
      description: 'Conoce las actividades y servicios culturales de la ciudad.',
      route: null
    }
  ];

  private readonly subs = new Subscription();
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private reservationService: ReservationService,
    private spaceService: SpaceService,
    private auth: AuthService
  ) {}

  get isAdmin(): boolean {
    return this.auth.isAdmin();
  }

  ngOnInit(): void {
    this.subs.add(
      combineLatest([
        this.reservationService.list(),
        this.spaceService.list()
      ]).subscribe(([reservations, spaces]) => {
        this.events = this.upcomingEvents(reservations, spaces);
        this.slides = this.popularSpaces(reservations, spaces);
        this.activeSlide = Math.min(this.activeSlide, Math.max(this.slides.length - 1, 0));
      })
    );
    this.resumeCarousel();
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

  /** Si la foto externa no carga, se usa la imagen por defecto. */
  usePhotoFallback(slide: PopularSlide): void {
    slide.photoUrl = HomeComponent.DEFAULT_PHOTO;
  }

  readableDate(date: string): string {
    return new Intl.DateTimeFormat('es', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    }).format(new Date(date + 'T12:00:00'));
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

