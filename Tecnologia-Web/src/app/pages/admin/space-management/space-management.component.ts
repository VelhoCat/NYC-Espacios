import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { WEEK_DAYS, Space } from '../../../models/space.model';
import { SPACE_TYPE_LABEL } from '../../../models/space-type.enum';
import { SpaceService } from '../../../services/space.service';
import { ReservationService } from '../../../services/reservation.service';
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

  constructor(
    private spaceService: SpaceService,
    private reservationService: ReservationService
  ) { }

  ngOnInit(): void {
    // Mensaje que deja el formulario al guardar (p. ej. cuántas reservas se cancelaron).
    const notice: unknown = history.state?.notice;
    if (typeof notice === 'string') {
      this.success = notice;
    }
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

  /** Abre o cierra la grilla de un espacio. Devuelve el id abierto (null si se cerró). */
  toggleSchedule(id: number): number | null {
    this.scheduleId = this.scheduleId === id ? null : id;
    return this.scheduleId;
  }

  /**
   * Habilita o deshabilita. Al deshabilitar, las reservas futuras se cancelan y se avisa
   * a cada ciudadano; las que están en uso se respetan hasta su término.
   */
  setEnabled(space: Space): boolean {
    this.updatingStatusId = space.id;
    const enabled = space.enabled === false;
    this.spaceService.setEnabled(space.id, enabled).subscribe({
      next: updated => {
        this.updatingStatusId = null;
        const affected = enabled ? [] : this.reservationService.handleSpaceChange(space.id, 'disabled', updated);
        this.success = enabled
          ? `Espacio "${updated.name}" habilitado en el catálogo.`
          : `Espacio "${updated.name}" deshabilitado. ${this.affectedText(affected.length)}`;
      },
      error: (error: Error) => {
        this.updatingStatusId = null;
        this.success = error.message;
      }
    });
    return !enabled;
  }

  /** Reservas futuras (pendientes o confirmadas) de un espacio: se muestran antes de deshabilitar o eliminar. */
  upcomingReservations(spaceId: number): number {
    return this.reservationService.countUpcomingActive(spaceId);
  }

  private affectedText(count: number): string {
    if (count === 0) {
      return 'No tenía reservas futuras.';
    }
    return `${count} reserva${count === 1 ? '' : 's'} futura${count === 1 ? '' : 's'} cancelada${count === 1 ? '' : 's'}; se avisó a cada ciudadano.`;
  }

  // ───── Eliminación con confirmación en línea ─────

  requestDelete(id: number): number {
    this.deletingId = id;
    this.success = '';
    return id;
  }

  cancelDelete(): boolean {
    this.deletingId = null;
    return true;
  }

  /** Elimina el espacio confirmado y cancela (con aviso) sus reservas futuras. */
  confirmDelete(): boolean {
    const id = this.deletingId;
    if (id === null) {
      return false;
    }

    const space = this.spaces.find(e => e.id === id);
    this.spaceService.remove(id).subscribe(() => {
      const affected = this.reservationService.handleSpaceChange(id, 'deleted');
      if (this.scheduleId === id) {
        this.scheduleId = null;
      }
      this.deletingId = null;
      this.success = `${space ? `Espacio "${space.name}" eliminado del catálogo.` : 'Espacio eliminado.'} ${this.affectedText(affected.length)}`;
    });
    return true;
  }
}
