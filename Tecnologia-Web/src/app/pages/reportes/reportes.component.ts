import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO, EstadoReserva } from '../../models/estado-reserva';
import { BLOQUES_HORARIOS, Reserva } from '../../models/reserva';
import { Espacio } from '../../models/espacio.model';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { EspacioService } from '../../services/espacio.service';

@Component({
  selector: 'app-reportes',
  templateUrl: './reportes.component.html',
  styleUrls: ['./reportes.component.css']
})
export class ReportesComponent implements OnInit, OnDestroy {

  reservas: Reserva[] = [];
  espacios: Espacio[] = [];

  filtroEspacioId: number | '' = '';
  filtroEstado: EstadoReserva | '' = '';

  /** Espacio elegido para la grilla de ocupacion */
  espacioGrillaId: number | '' = '';

  readonly configEstado = CONFIG_ESTADO;
  readonly estados = Object.values(EstadoReserva);
  readonly bloques = BLOQUES_HORARIOS.slice(0, -1);   // cada bloque cubre [hora, hora+1)

  private subs: Subscription[] = [];

  constructor(
    private cicloReserva: CicloReservaService,
    private espacioService: EspacioService
  ) { }

  ngOnInit(): void {
    this.subs.push(
      this.cicloReserva.listar().subscribe(reservas => this.reservas = reservas),
      this.espacioService.listar().subscribe(espacios => {
        this.espacios = espacios;
        if (this.espacioGrillaId === '' && espacios.length > 0) {
          this.espacioGrillaId = espacios[0].id;
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  // ---------- Indicadores ----------

  /** Vigente = ocupa horario: pendiente o confirmada */
  private esVigente(r: Reserva): boolean {
    return r.estado === EstadoReserva.Pendiente || r.estado === EstadoReserva.Confirmada;
  }

  get totalSolicitudes(): number {
    return this.reservas.length;
  }

  get totalConfirmadas(): number {
    return this.reservas.filter(r => r.estado === EstadoReserva.Confirmada).length;
  }

  get horasReservadas(): number {
    return this.reservas
      .filter(r => this.esVigente(r))
      .reduce((total, r) => total + this.duracionHoras(r), 0);
  }

  get ingresosEstimados(): number {
    return this.reservas
      .filter(r => this.esVigente(r))
      .reduce((total, r) => total + (r.costoTotal ?? 0), 0);
  }

  private duracionHoras(r: Reserva): number {
    return Number(r.horaFin.split(':')[0]) - Number(r.horaInicio.split(':')[0]);
  }

  // ---------- Listado filtrable ----------

  get reservasFiltradas(): Reserva[] {
    return this.reservas.filter(r => {
      const cumpleEspacio = this.filtroEspacioId === '' || r.espacioId === Number(this.filtroEspacioId);
      const cumpleEstado = this.filtroEstado === '' || r.estado === this.filtroEstado;
      return cumpleEspacio && cumpleEstado;
    });
  }

  // ---------- Grilla de ocupacion (proximos 7 dias) ----------

  get dias(): string[] {
    const resultado: string[] = [];
    for (let i = 0; i < 7; i++) {
      const fecha = new Date();
      fecha.setDate(fecha.getDate() + i);
      const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
      resultado.push(local.toISOString().slice(0, 10));
    }
    return resultado;
  }

  ocupado(fecha: string, bloque: string): boolean {
    if (this.espacioGrillaId === '') {
      return false;
    }
    const id = Number(this.espacioGrillaId);
    return this.reservas.some(r =>
      r.espacioId === id &&
      r.fecha === fecha &&
      this.esVigente(r) &&
      bloque >= r.horaInicio &&
      bloque < r.horaFin
    );
  }

  nombreEspacio(id: number): string {
    return this.espacios.find(e => e.id === id)?.nombre ?? 'Espacio ' + id;
  }
}
