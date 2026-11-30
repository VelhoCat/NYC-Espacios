import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

import { Space } from '../../models/space.model';
import { SPACE_TYPE_LABEL } from '../../models/space-type.enum';
import { PriceLevel, priceLevelFromRate } from '../../models/price-level.enum';

const DEFAULT_PHOTO = 'assets/space-default.svg';

/**
 * Tarjeta reutilizable de un espacio público (catálogo de Espacios Públicos).
 * - @Input  space: el componente padre le entrega el espacio a mostrar.
 * - @Input  selected: si su horario está abierto (cambia el texto del botón).
 * - @Output reserve: avisa al padre qué espacio eligió el usuario;
 *   el padre decide qué hacer (abrir o cerrar el horario).
 */
@Component({
  selector: 'app-space-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './space-card.component.html',
  styleUrls: ['./space-card.component.css']
})
export class SpaceCardComponent {

  @Input() space!: Space;
  @Input() selected = false;
  @Input() tags: string[] = [];

  @Output() reserve = new EventEmitter<Space>();

  /** Si la foto externa no carga se muestra la imagen por defecto. */
  photoFailed = false;

  get photo(): string {
    return this.photoFailed ? DEFAULT_PHOTO : (this.space.photoUrl || DEFAULT_PHOTO);
  }

  get typeLabel(): string {
    return SPACE_TYPE_LABEL[this.space.type];
  }

  get location(): string {
    return this.space.address
      ? `${this.space.district} · ${this.space.address}`
      : this.space.district;
  }

  get price(): string {
    return this.space.hourlyRate > 0 ? `$${this.space.hourlyRate}/h` : 'Sin costo';
  }

  get priceLevel(): string {
    const level = priceLevelFromRate(this.space.hourlyRate);
    if (level === PriceLevel.FREE) { return 'Gratis'; }
    if (level === PriceLevel.LOW) { return 'Bajo'; }
    if (level === PriceLevel.MEDIUM) { return 'Medio'; }
    return 'Alto';
  }

  usePhotoFallback(): boolean {
    this.photoFailed = true;
    return this.photoFailed;
  }

  /** Emite el espacio al padre y lo devuelve. */
  onReserve(): Space {
    this.reserve.emit(this.space);
    return this.space;
  }
}
