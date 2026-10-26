import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { DISTRICTS, Space } from '../../models/space.model';
import { PriceLevel } from '../../models/price-level.enum';
import { SPACE_TYPES } from '../../models/space-type.enum';
import { SpaceService } from '../../services/space.service';

type CapacityRange = 'todas' | 'hasta50' | 'hasta100' | 'hasta200' | 'mas200';

/** Botones de capacidad (los mismos rangos que usa el formulario de reserva). */
const CAPACITY_RANGES: { value: CapacityRange; label: string }[] = [
  { value: 'todas', label: 'Cualquier capacidad' },
  { value: 'hasta50', label: '1–50' },
  { value: 'hasta100', label: '51–100' },
  { value: 'hasta200', label: '101–200' },
  { value: 'mas200', label: 'Más de 200' }
];

/**
 * Apartado Espacios Públicos: todos los espacios habilitados con filtros.
 * Cada tarjeta es un TarjetaEspacioComponent (@Input espacio, @Output reservar)
 * y el carrusel se controla con @ViewChild.
 *
 * Acepta filtros por URL (query params), p. ej. desde Inicio:
 *   /espacios?tipo=cancha_deportiva   → filtra por tipo
 *   /espacios?precio=gratuito         → solo espacios gratuitos
 */
@Component({
  selector: 'app-catalog',
  templateUrl: './catalog.component.html',
  styleUrls: ['./catalog.component.css']
})
export class CatalogComponent implements OnInit, OnDestroy {

  @ViewChild('carousel') private carousel?: ElementRef<HTMLDivElement>;

  spaces: Space[] = [];
  dragging = false;

  readonly types = SPACE_TYPES;
  readonly districts = DISTRICTS;
  readonly capacityRanges = CAPACITY_RANGES;

  selectedType = '';
  selectedDistrict = '';
  selectedCapacity: CapacityRange = 'todas';
  searchText = '';
  onlyFree = false;

  private readonly subs = new Subscription();
  private dragStartX = 0;
  private initialScroll = 0;
  private dragPointerId: number | null = null;
  private didDrag = false;

  constructor(
    private spaceService: SpaceService,
    private router: Router,
    private route: ActivatedRoute
  ) { }

  ngOnInit(): void {
    this.subs.add(this.spaceService.list().subscribe(spaces => {
      this.spaces = spaces.filter(space => space.enabled !== false);
    }));

    // Se escucha la URL (no solo el snapshot) para que funcione aunque ya estemos en /espacios.
    this.subs.add(this.route.queryParamMap.subscribe(params => {
      const type = params.get('tipo') ?? '';
      this.selectedType = this.types.some(option => option.value === type) ? type : '';
      this.onlyFree = params.get('precio') === 'gratuito';
      this.resetCarousel();
    }));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get filteredSpaces(): Space[] {
    const text = this.searchText.trim().toLowerCase();
    return this.spaces.filter(space =>
      (this.selectedType === '' || space.type === this.selectedType) &&
      (this.selectedDistrict === '' || space.district === this.selectedDistrict) &&
      this.matchesCapacity(space.capacity) &&
      (!this.onlyFree || this.isFree(space)) &&
      (text === '' ||
        space.name.toLowerCase().includes(text) ||
        (space.description ?? '').toLowerCase().includes(text))
    );
  }

  /** Respuesta al @Output de la tarjeta: se abre el detalle del espacio elegido. */
  goToReserve(space: Space): void {
    this.router.navigate(['/espacio', space.id]);
  }

  selectCapacity(range: CapacityRange): void {
    this.selectedCapacity = range;
    this.resetCarousel();
  }

  toggleOnlyFree(): void {
    this.onlyFree = !this.onlyFree;
    this.resetCarousel();
  }

  isCapacity(range: CapacityRange): boolean {
    return this.selectedCapacity === range;
  }

  clearFilters(): void {
    this.selectedType = '';
    this.selectedDistrict = '';
    this.selectedCapacity = 'todas';
    this.searchText = '';
    this.onlyFree = false;
    this.resetCarousel();
    // También se limpian los filtros que venían en la URL
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  // ───── Carrusel (controlado con @ViewChild) ─────

  resetCarousel(): void {
    if (this.carousel) {
      this.carousel.nativeElement.scrollLeft = 0;
    }
  }

  scrollCarousel(address: -1 | 1): void {
    const carousel = this.carousel?.nativeElement;
    if (carousel) {
      carousel.scrollBy({
        left: address * carousel.clientWidth * 0.8,
        behavior: 'smooth'
      });
    }
  }

  startDrag(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0) {
      return;
    }

    const carousel = event.currentTarget as HTMLDivElement;
    this.dragPointerId = event.pointerId;
    this.dragStartX = event.clientX;
    this.initialScroll = carousel.scrollLeft;
    this.didDrag = false;
  }

  drag(event: PointerEvent): void {
    if (this.dragPointerId !== event.pointerId) {
      return;
    }

    const distance = event.clientX - this.dragStartX;
    if (!this.dragging && Math.abs(distance) > 5) {
      this.dragging = true;
      (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
    }

    if (this.dragging) {
      event.preventDefault();
      this.didDrag = true;
      (event.currentTarget as HTMLDivElement).scrollLeft = this.initialScroll - distance;
    }
  }

  endDrag(event: PointerEvent): void {
    if (this.dragPointerId !== event.pointerId) {
      return;
    }

    const carousel = event.currentTarget as HTMLDivElement;
    if (carousel.hasPointerCapture(event.pointerId)) {
      carousel.releasePointerCapture(event.pointerId);
    }
    this.dragPointerId = null;
    this.dragging = false;
  }

  /** Evita que soltar el mouse después de arrastrar cuente como clic en una tarjeta. */
  preventClickAfterDrag(event: MouseEvent): void {
    if (this.didDrag) {
      event.preventDefault();
      event.stopPropagation();
      this.didDrag = false;
    }
  }

  private isFree(space: Space): boolean {
    return space.priceLevel === PriceLevel.FREE || Number(space.hourlyRate) <= 0;
  }

  private matchesCapacity(capacity: number): boolean {
    switch (this.selectedCapacity) {
      case 'hasta50': return capacity <= 50;
      case 'hasta100': return capacity > 50 && capacity <= 100;
      case 'hasta200': return capacity > 100 && capacity <= 200;
      case 'mas200': return capacity > 200;
      default: return true;
    }
  }
}
