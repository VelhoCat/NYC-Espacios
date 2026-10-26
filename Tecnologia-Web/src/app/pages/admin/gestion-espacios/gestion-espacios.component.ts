import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { DIAS_SEMANA, Espacio } from '../../../models/espacio.model';
import { ETIQUETA_TIPO_ESPACIO } from '../../../models/tipoespacio.enum';
import { EspacioService } from '../../../services/espacio.service';
import { HorarioSemanaComponent } from '../../../components/horario-semana/horario-semana.component';


/**
 * Apartado "Gestionar espacios" de administración:
 * listado con búsqueda, horarios (misma grilla que ve el ciudadano),
 * edición (navega a /admin/crear-espacio/:id) y eliminación con confirmación.
 */
@Component({
  selector: 'app-gestion-espacios',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, HorarioSemanaComponent],
  templateUrl: './gestion-espacios.component.html',
  styleUrls: ['./gestion-espacios.component.css']
})
export class GestionEspaciosComponent implements OnInit, OnDestroy {

  espacios: Espacio[] = [];
  filtro = '';
  exito = '';

  /** id del espacio cuya eliminación espera confirmación. */
  eliminandoId: number | null = null;
  actualizandoEstadoId: number | null = null;

  /** id del espacio cuya grilla de horarios está desplegada. */
  horariosId: number | null = null;

  private sub?: Subscription;

  constructor(private espacioService: EspacioService) { }

  ngOnInit(): void {
    this.sub = this.espacioService.listar().subscribe(espacios => {
      this.espacios = espacios;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get espaciosFiltrados(): Espacio[] {
    const texto = this.filtro.trim().toLowerCase();
    if (!texto) {
      return this.espacios;
    }
    return this.espacios.filter(e =>
      e.nombre.toLowerCase().includes(texto) ||
      e.distrito.toLowerCase().includes(texto) ||
      ETIQUETA_TIPO_ESPACIO[e.tipo].toLowerCase().includes(texto)
    );
  }

  etiquetaTipo(espacio: Espacio): string {
    return ETIQUETA_TIPO_ESPACIO[espacio.tipo];
  }

  resumenDias(espacio: Espacio): string {
    const abiertos = espacio.diasDisponibles ?? [1, 2, 3, 4, 5];
    if (abiertos.length === 5) { return 'Lun a Vie'; }
    if (abiertos.length === 0) { return 'Sin días'; }
    return DIAS_SEMANA
      .filter(d => abiertos.includes(d.valor))
      .map(d => d.corto)
      .join(' · ');
  }

  // ───── Horarios (misma grilla que ve el ciudadano) ─────

  get espacioHorarios(): Espacio | null {
    return this.espacios.find(e => e.id === this.horariosId) ?? null;
  }

  alternarHorarios(id: number): void {
    this.horariosId = this.horariosId === id ? null : id;
  }

  cambiarHabilitado(espacio: Espacio): void {
    this.actualizandoEstadoId = espacio.id;
    const habilitado = espacio.habilitado === false;
    this.espacioService.cambiarHabilitado(espacio.id, habilitado).subscribe({
      next: actualizado => {
        this.actualizandoEstadoId = null;
        this.exito = habilitado
          ? `Espacio "${actualizado.nombre}" habilitado en el catálogo.`
          : `Espacio "${actualizado.nombre}" deshabilitado; sus reservas existentes se conservan.`;
      },
      error: (error: Error) => {
        this.actualizandoEstadoId = null;
        this.exito = error.message;
      }
    });
  }

  // ───── Eliminación con confirmación en línea ─────

  pedirEliminar(id: number): void {
    this.eliminandoId = id;
    this.exito = '';
  }

  cancelarEliminar(): void {
    this.eliminandoId = null;
  }

  confirmarEliminar(): void {
    const id = this.eliminandoId;
    if (id === null) {
      return;
    }

    const espacio = this.espacios.find(e => e.id === id);
    this.espacioService.eliminar(id).subscribe(() => {
      if (this.horariosId === id) {
        this.horariosId = null;
      }
      this.eliminandoId = null;
      this.exito = espacio
        ? `Espacio "${espacio.nombre}" eliminado del catálogo`
        : 'Espacio eliminado';
    });
  }
}
