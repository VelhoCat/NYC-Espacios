import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO, EstadoReserva } from '../../models/estado-reserva';
import { Reserva } from '../../models/reserva';
import { Espacio } from '../../models/espacio.model';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { EspacioService } from '../../services/espacio.service';
import { ReporteCiudadanoService } from '../../services/reporte-ciudadano.service';
import { ReporteCiudadano } from '../../models/reporte-ciudadano';

@Component({
  selector: 'app-reportes',
  templateUrl: './reportes.component.html',
  styleUrls: ['./reportes.component.css']
})
export class ReportesComponent implements OnInit, OnDestroy {

  reservas: Reserva[] = [];
  espacios: Espacio[] = [];
  reportesCiudadanos: ReporteCiudadano[] = [];

  filtroEspacioId: number | '' = '';
  filtroEstado: EstadoReserva | '' = '';

  readonly configEstado = CONFIG_ESTADO;
  readonly estados = Object.values(EstadoReserva);

  /** Borradores de reporte por id de reserva. */
  borradores: Record<string, string> = {};

  /** id de la reserva cuyo reporte publicado se está editando. */
  editandoId: string | null = null;

  mensaje = '';
  error = '';

  private subs: Subscription[] = [];

  constructor(
    private cicloReserva: CicloReservaService,
    private espacioService: EspacioService,
    private reportesService: ReporteCiudadanoService
  ) { }

  ngOnInit(): void {
    this.subs.push(
      this.cicloReserva.listar().subscribe(reservas => this.reservas = reservas),
      this.espacioService.listar().subscribe(espacios => this.espacios = espacios),
      this.reportesService.listar().subscribe(reportes => this.reportesCiudadanos = reportes)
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

  // ---------- Reportes por reserva ----------

  /** Reservas confirmadas: sobre ellas se publican los reportes. */
  get confirmadas(): Reserva[] {
    return this.reservas.filter(r => r.estado === EstadoReserva.Confirmada);
  }

  get totalReportes(): number {
    return this.reservas.filter(r => r.reporte !== undefined).length;
  }

  puedeReportar(reserva: Reserva): boolean {
    return this.cicloReserva.puedePublicarReporte(reserva);
  }

  editarReporte(reserva: Reserva): void {
    this.editandoId = reserva.id;
    this.borradores[reserva.id] = reserva.reporte ?? '';
  }

  cancelarReporte(reserva: Reserva): void {
    this.editandoId = this.editandoId === reserva.id ? null : this.editandoId;
    delete this.borradores[reserva.id];
  }

  publicarReporte(reserva: Reserva): void {
    this.mensaje = '';
    this.error = '';

    const texto = (this.borradores[reserva.id] ?? '').trim();
    if (!texto) {
      this.error = 'Escribe el reporte antes de publicarlo.';
      return;
    }

    this.cicloReserva.publicarReporte(reserva.id, texto).subscribe({
      next: actualizada => {
        delete this.borradores[reserva.id];
        this.editandoId = null;
        this.mensaje = `Reporte publicado en la reserva de ${actualizada.nombreEspacio} (${actualizada.fecha}).`;
      },
      error: (e: Error) => this.error = e.message
    });
  }

  fechaLegible(fecha: string): string {
    return fecha.split('-').reverse().join('/');
  }

  // ---------- Listado filtrable ----------

  get reservasFiltradas(): Reserva[] {
    return this.reservas.filter(r => {
      const cumpleEspacio = this.filtroEspacioId === '' || r.espacioId === Number(this.filtroEspacioId);
      const cumpleEstado = this.filtroEstado === '' || r.estado === this.filtroEstado;
      return cumpleEspacio && cumpleEstado;
    });
  }
}
