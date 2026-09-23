import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { Espacio } from '../../models/espacio';
import { BLOQUES_HORARIOS } from '../../models/reserva';
import { CicloReservaService } from '../../services/ciclo-reserva.service';

@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.component.html',
  styleUrls: ['./catalogo.component.css']
})
export class CatalogoComponent {

  readonly espacios: Espacio[] = [
    {
      id: 1,
      nombre: 'Cancha Deportiva Riverside',
      ubicacion: 'Riverside Park, Manhattan',
      tipo: 'Cancha deportiva',
      capacidad: 30,
      tarifaHora: 25,
      descripcion: 'Cancha al aire libre para actividades deportivas y comunitarias.'
    },
    {
      id: 2,
      nombre: 'Salón Comunitario Brooklyn Heights',
      ubicacion: 'Brooklyn Heights, Brooklyn',
      tipo: 'Salón comunitario',
      capacidad: 60,
      tarifaHora: 40,
      descripcion: 'Salón cerrado para reuniones, talleres y actividades vecinales.'
    },
    {
      id: 3,
      nombre: 'Sala Cultural Queens',
      ubicacion: 'Jackson Heights, Queens',
      tipo: 'Sala cultural',
      capacidad: 40,
      tarifaHora: 30,
      descripcion: 'Espacio interior para charlas, exposiciones y encuentros culturales.'
    }
  ];

  readonly horasInicio = BLOQUES_HORARIOS.slice(0, -1);
  readonly fechaMinima = this.fechaFutura(2);
  espacioSeleccionado: Espacio | null = null;
  fecha = '';
  horaInicio = '';
  horaFin = '';
  asistentes = 1;
  proposito = '';
  mensajeError = '';
  guardando = false;

  constructor(
    private cicloReserva: CicloReservaService,
    private router: Router
  ) {}

  get horasFin(): string[] {
    return BLOQUES_HORARIOS.filter(hora => hora > this.horaInicio);
  }

  get costoEstimado(): number {
    if (!this.espacioSeleccionado || !this.horaInicio || !this.horaFin) {
      return 0;
    }
    const minutos = this.aMinutos(this.horaFin) - this.aMinutos(this.horaInicio);
    return Math.max(0, minutos / 60) * this.espacioSeleccionado.tarifaHora;
  }

  seleccionar(espacio: Espacio): void {
    this.espacioSeleccionado = espacio;
    this.mensajeError = '';
  }

  alCambiarInicio(): void {
    if (this.horaFin && this.horaFin <= this.horaInicio) {
      this.horaFin = '';
    }
  }

  reservar(): void {
    this.mensajeError = '';
    const espacio = this.espacioSeleccionado;
    if (!espacio) {
      this.mensajeError = 'Primero selecciona un espacio.';
      return;
    }
    if (!this.fecha || !this.horaInicio || !this.horaFin) {
      this.mensajeError = 'Completa la fecha y el horario.';
      return;
    }
    if (!Number.isInteger(this.asistentes) || this.asistentes < 1 || this.asistentes > espacio.capacidad) {
      this.mensajeError = `La cantidad de asistentes debe estar entre 1 y ${espacio.capacidad}.`;
      return;
    }

    this.guardando = true;
    this.cicloReserva.crear({
      espacioId: espacio.id,
      nombreEspacio: espacio.nombre,
      fecha: this.fecha,
      horaInicio: this.horaInicio,
      horaFin: this.horaFin,
      asistentes: this.asistentes,
      proposito: this.proposito.trim() || undefined,
      tarifaHora: espacio.tarifaHora
    }).subscribe({
      next: () => this.router.navigate(['/reservas'], { queryParams: { creada: 1 } }),
      error: (error: Error) => {
        this.guardando = false;
        this.mensajeError = error.message;
      }
    });
  }

  private aMinutos(hora: string): number {
    const [horas, minutos] = hora.split(':').map(Number);
    return horas * 60 + minutos;
  }

  private fechaFutura(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
