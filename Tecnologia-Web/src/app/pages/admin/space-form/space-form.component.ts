import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { WEEK_DAYS, DISTRICTS, Space, SERVICES } from '../../../models/space.model';
import { emptySpaceForm, SpaceFormData } from '../../../models/forms/space-form-data';
import { PRICE_LEVEL_LABEL, priceLevelFromRate, PRICE_LEVELS } from '../../../models/price-level.enum';
import { SPACE_TYPE_LABEL, SPACE_TYPES } from '../../../models/space-type.enum';
import { SpaceService } from '../../../services/space.service';


/**
 * Apartado "Crear espacio" de administración.
 * El mismo formulario sirve para editar: la ruta /admin/crear-espacio/:id
 * carga el espacio por parámetro (HU: llamar por parámetro).
 */
@Component({
  selector: 'app-space-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './space-form.component.html',
  styleUrls: ['./space-form.component.css']
})
export class SpaceFormComponent implements OnInit, OnDestroy {

  form: SpaceFormData = emptySpaceForm();

  types = SPACE_TYPES;
  districts = DISTRICTS;
  services = SERVICES;
  priceLevels = PRICE_LEVELS;
  days = WEEK_DAYS;

  saving = false;
  success = '';
  error = '';

  /** id del espacio en edición (viene por parámetro de ruta); null = creando. */
  editingId: number | null = null;

  private sub?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private spaceService: SpaceService
  ) { }

  ngOnInit(): void {
    this.sub = this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id === null) {
        this.editingId = null;
        this.form = emptySpaceForm();
        return;
      }
      this.loadForEdit(Number(id));
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private loadForEdit(id: number): void {
    this.spaceService.getById(id).subscribe({
      next: space => {
        this.editingId = space.id;
        this.form = this.toFormData(space);
      },
      error: (e: Error) => {
        this.error = e.message;
        this.editingId = null;
      }
    });
  }

  private toFormData(space: Space): SpaceFormData {
    return {
      name: space.name,
      type: space.type,
      district: space.district,
      address: space.address ?? '',
      capacity: space.capacity,
      isCovered: space.isCovered,
      hourlyRate: space.hourlyRate,
      priceLevel: priceLevelFromRate(space.hourlyRate),
      services: [...space.services],
      description: space.description ?? '',
      photoUrl: space.photoUrl ?? '',
      rules: space.rules ?? '',
      openingTime: space.openingTime,
      closingTime: space.closingTime,
      availableDays: [...(space.availableDays ?? [1, 2, 3, 4, 5])]
    };
  }

  // ───── Vista previa ─────

  get selectedTypeLabel(): string {
    return SPACE_TYPE_LABEL[this.form.type];
  }

  get priceLevelLabel(): string {
    return PRICE_LEVEL_LABEL[priceLevelFromRate(this.form.hourlyRate)];
  }

  recalculatePriceLevel(): void {
    this.form.priceLevel = priceLevelFromRate(this.form.hourlyRate);
  }

  get daysSummary(): string {
    const chosenDays = this.days.filter(d => this.form.availableDays.includes(d.value));
    if (chosenDays.length === 0) { return 'Sin días disponibles'; }
    if (chosenDays.length === 5) { return 'Lunes a viernes'; }
    return chosenDays.map(d => d.short).join(' · ');
  }

  // ───── Días y servicios (pastillas) ─────

  isDaySelected(value: number): boolean {
    return this.form.availableDays.includes(value);
  }

  toggleDay(value: number): void {
    this.form.availableDays = this.isDaySelected(value)
      ? this.form.availableDays.filter(d => d !== value)
      : [...this.form.availableDays, value].sort();
  }

  isServiceSelected(s: string): boolean {
    return this.form.services.includes(s);
  }

  toggleService(s: string): void {
    this.form.services = this.isServiceSelected(s)
      ? this.form.services.filter(x => x !== s)
      : [...this.form.services, s];
  }

  // ───── Fotografía ─────

  /** Tamaño máximo de la fotografía: localStorage tiene ~5 MB en total. */
  private readonly MAX_PHOTO_SIZE = 1_000_000;

  onPhotoSelected(event: Event): void {
    this.error = '';
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.error = 'El archivo debe ser una imagen (jpg, png, webp...)';
      input.value = '';
      return;
    }
    if (file.size > this.MAX_PHOTO_SIZE) {
      this.error = 'La imagen no puede superar 1 MB';
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => this.form.photoUrl = reader.result as string;
    reader.readAsDataURL(file);
  }

  removePhoto(): void {
    this.form.photoUrl = '';
  }

  // ───── Acciones ─────

  clear(): void {
    this.form = emptySpaceForm();
    this.success = '';
    this.error = '';
  }

  cancelEdit(): void {
    this.router.navigate(['/admin/espacios']);
  }

  /** Crea o actualiza según haya o no un espacio en edición. */
  saveSpace(): void {
    this.success = '';
    this.error = '';

    if (!this.form.name.trim()) {
      this.error = 'El nombre es obligatorio';
      return;
    }
    if (this.form.capacity < 1) {
      this.error = 'La capacidad debe ser mayor que cero';
      return;
    }
    if (this.form.availableDays.length === 0) {
      this.error = 'Debes elegir al menos un día disponible';
      return;
    }
    if (this.form.closingTime <= this.form.openingTime) {
      this.error = 'La última hora de inicio debe ser posterior a la apertura';
      return;
    }

    this.recalculatePriceLevel();
    const wasEditing = this.editingId !== null;
    this.saving = true;
    const request = this.editingId === null
      ? this.spaceService.create(this.form)
      : this.spaceService.update(this.editingId, this.form);

    request.subscribe({
      next: space => {
        this.success = this.editingId === null
          ? `Espacio "${space.name}" creado. Ya aparece en el catálogo y en Gestionar espacios.`
          : `Espacio "${space.name}" actualizado.`;
        if (!wasEditing) {
          this.form = emptySpaceForm();
          this.saving = false;
          return;
        }
        this.saving = false;
        this.router.navigate(['/admin/espacios']);
      },
      error: (e: Error) => {
        this.error = e.message;
        this.saving = false;
      }
    });
  }
}
