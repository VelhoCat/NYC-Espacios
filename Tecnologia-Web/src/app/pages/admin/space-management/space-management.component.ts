import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { WEEK_DAYS, Space } from '../../../models/space.model';
import { SPACE_TYPE_LABEL } from '../../../models/space-type.enum';
import { SpaceService } from '../../../services/space.service';
import { WeeklyScheduleComponent } from '../../../components/weekly-schedule/weekly-schedule.component';


/**
 * Apartado "Gestionar espacios" de administración:
 * listado con búsqueda, horarios (misma grilla que ve el ciudadano),
 * edición (navega a /admin/crear-espacio/:id) y eliminación con confirmación.
 */
@Component({
  selector: 'app-space-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, WeeklyScheduleComponent],
  templateUrl: './space-management.component.html',
  styleUrls: ['./space-management.component.css']
})
export class SpaceManagementComponent implements OnInit, OnDestroy {

  spaces: Space[] = [];
  filter = '';
  success = '';

  /** id del espacio cuya eliminación espera confirmación. */
  deletingId: number | null = null;
  updatingStatusId: number | null = null;

  /** id del espacio cuya grilla de horarios está desplegada. */
  scheduleId: number | null = null;

  private sub?: Subscription;

  constructor(private spaceService: SpaceService) { }

  ngOnInit(): void {
    this.sub = this.spaceService.list().subscribe(spaces => {
      this.spaces = spaces;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get filteredSpaces(): Space[] {
    const text = this.filter.trim().toLowerCase();
    if (!text) {
      return this.spaces;
    }
    return this.spaces.filter(e =>
      e.name.toLowerCase().includes(text) ||
      e.district.toLowerCase().includes(text) ||
      SPACE_TYPE_LABEL[e.type].toLowerCase().includes(text)
    );
  }

  typeLabel(space: Space): string {
    return SPACE_TYPE_LABEL[space.type];
  }

  daysSummary(space: Space): string {
    const openDays = space.availableDays ?? [1, 2, 3, 4, 5];
    if (openDays.length === 5) { return 'Lun a Vie'; }
    if (openDays.length === 0) { return 'Sin días'; }
    return WEEK_DAYS
      .filter(d => openDays.includes(d.value))
      .map(d => d.short)
      .join(' · ');
  }

  // ───── Horarios (misma grilla que ve el ciudadano) ─────

  get scheduleSpace(): Space | null {
    return this.spaces.find(e => e.id === this.scheduleId) ?? null;
  }

  toggleSchedule(id: number): void {
    this.scheduleId = this.scheduleId === id ? null : id;
  }

  setEnabled(space: Space): void {
    this.updatingStatusId = space.id;
    const enabled = space.enabled === false;
    this.spaceService.setEnabled(space.id, enabled).subscribe({
      next: updated => {
        this.updatingStatusId = null;
        this.success = enabled
          ? `Espacio "${updated.name}" habilitado en el catálogo.`
          : `Espacio "${updated.name}" deshabilitado; sus reservas existentes se conservan.`;
      },
      error: (error: Error) => {
        this.updatingStatusId = null;
        this.success = error.message;
      }
    });
  }

  // ───── Eliminación con confirmación en línea ─────

  requestDelete(id: number): void {
    this.deletingId = id;
    this.success = '';
  }

  cancelDelete(): void {
    this.deletingId = null;
  }

  confirmDelete(): void {
    const id = this.deletingId;
    if (id === null) {
      return;
    }

    const space = this.spaces.find(e => e.id === id);
    this.spaceService.remove(id).subscribe(() => {
      if (this.scheduleId === id) {
        this.scheduleId = null;
      }
      this.deletingId = null;
      this.success = space
        ? `Espacio "${space.name}" eliminado del catálogo`
        : 'Espacio eliminado';
    });
  }
}
