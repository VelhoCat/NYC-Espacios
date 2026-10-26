import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { Space } from '../../models/space.model';
import { SPACE_TYPE_LABEL } from '../../models/space-type.enum';

/**
 * Tarjeta reutilizable de un espacio público.
 * - @Input  espacio: el componente padre le entrega el espacio a mostrar.
 * - @Output reservar: avisa al padre qué espacio eligió el usuario
 *   (el padre decide qué hacer, por ejemplo navegar al detalle).
 */
@Component({
  selector: 'app-space-card',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './space-card.component.html',
  styleUrls: ['./space-card.component.css']
})
export class SpaceCardComponent {

  @Input() space!: Space;

  @Output() reserve = new EventEmitter<Space>();

  get typeLabel(): string {
    return SPACE_TYPE_LABEL[this.space.type];
  }

  get location(): string {
    return this.space.address
      ? `${this.space.address}, ${this.space.district}`
      : this.space.district;
  }

  get price(): string {
    return this.space.hourlyRate > 0 ? `$${this.space.hourlyRate}/h` : 'Gratuito';
  }

  onReserve(): void {
    this.reserve.emit(this.space);
  }
}
