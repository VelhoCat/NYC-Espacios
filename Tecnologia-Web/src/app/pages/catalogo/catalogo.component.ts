import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Subscription } from 'rxjs';

import { DISTRITOS, Espacio } from '../../models/espacio.model';
import { ETIQUETA_TIPO_ESPACIO, TIPOS_ESPACIO } from '../../models/tipoespacio.enum';
import { EspacioService } from '../../services/espacio.service';

type CapacityRange = 'all' | 'small' | 'medium' | 'large' | 'xlarge';

/**
 * Apartado Catálogo: todos los espacios públicos, con filtros completos.
 * La reserva rápida del inicio muestra solo los populares; aquí está todo.
 */
@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.component.html',
  styleUrls: ['./catalogo.component.css']
})
export class CatalogoComponent implements OnInit, OnDestroy {

  @ViewChild('carousel') private carousel?: ElementRef<HTMLDivElement>;

  spaces: Espacio[] = [];
  isDragging = false;

  readonly types = TIPOS_ESPACIO;
  readonly districts = DISTRITOS;

  selectedType = '';
  selectedDistrict = '';
  selectedCapacity: CapacityRange = 'all';
  searchText = '';

  private sub?: Subscription;
  private dragStartX = 0;
  private dragStartScrollLeft = 0;
  private dragPointerId: number | null = null;
  private dragged = false;

  constructor(private spaceService: EspacioService) { }

  ngOnInit(): void {
<<<<<<< Updated upstream
    this.sub = this.espacioService.listar().subscribe(espacios => {
      this.espacios = espacios.filter(espacio => espacio.habilitado !== false);
=======
    this.sub = this.spaceService.listar().subscribe(spaces => {
      this.spaces = spaces;
>>>>>>> Stashed changes
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get filteredSpaces(): Espacio[] {
    const text = this.searchText.trim().toLowerCase();
    return this.spaces.filter(space =>
      (this.selectedType === '' || space.tipo === this.selectedType) &&
      (this.selectedDistrict === '' || space.distrito === this.selectedDistrict) &&
      this.matchesCapacity(space.capacidad) &&
      (text === '' ||
        space.nombre.toLowerCase().includes(text) ||
        (space.descripcion ?? '').toLowerCase().includes(text))
    );
  }

  typeLabel(space: Espacio): string {
    return ETIQUETA_TIPO_ESPACIO[space.tipo];
  }

  setCapacity(range: CapacityRange): void {
    this.selectedCapacity = range;
  }

  resetCarousel(): void {
    if (this.carousel) {
      this.carousel.nativeElement.scrollLeft = 0;
    }
  }

  scrollCarousel(direction: -1 | 1): void {
    const carousel = this.carousel?.nativeElement;
    if (carousel) {
      carousel.scrollBy({
        left: direction * carousel.clientWidth * 0.8,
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
    this.dragStartScrollLeft = carousel.scrollLeft;
    this.dragged = false;
  }

  drag(event: PointerEvent): void {
    if (this.dragPointerId !== event.pointerId) {
      return;
    }

    const distance = event.clientX - this.dragStartX;
    if (!this.isDragging && Math.abs(distance) > 5) {
      this.isDragging = true;
      (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
    }

    if (this.isDragging) {
      event.preventDefault();
      this.dragged = true;
      (event.currentTarget as HTMLDivElement).scrollLeft = this.dragStartScrollLeft - distance;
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
    this.isDragging = false;
  }

  suppressClickAfterDrag(event: MouseEvent): void {
    if (this.dragged) {
      event.preventDefault();
      event.stopPropagation();
      this.dragged = false;
    }
  }

  isCapacity(range: CapacityRange): boolean {
    return this.selectedCapacity === range;
  }

  clearFilters(): void {
    this.selectedType = '';
    this.selectedDistrict = '';
    this.selectedCapacity = 'all';
    this.searchText = '';
    this.resetCarousel();
  }

  private matchesCapacity(capacity: number): boolean {
    switch (this.selectedCapacity) {
      case 'small': return capacity <= 50;
      case 'medium': return capacity > 50 && capacity <= 100;
      case 'large': return capacity > 100 && capacity <= 200;
      case 'xlarge': return capacity > 200;
      default: return true;
    }
  }
}
