import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO, EstadoReserva } from '../../models/estado-reserva';
import { Reserva } from '../../models/reserva';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { AuthService } from '../../services/auth.service';
import { PoliticaReservaService } from '../../services/politica-reserva.service';

@Component({
  selector: 'app-reservas',
  templateUrl: './reservas.component.html',
  styleUrls: ['./reservas.component.css']
})
export class ReservasComponent implements OnInit, OnDestroy {

  reservas: Reserva[] = [];
  cargando = true;
  reservaACancelar: Reserva | null = null;
  mensaje = '';
  mensajeError = false;

  readonly configEstado = CONFIG_ESTADO;
  private sub?: Subscription;

  constructor(
    private cicloReserva: CicloReservaService,
    private politica: PoliticaReservaService,
    private ruta: ActivatedRoute,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    if (this.ruta.snapshot.queryParamMap.get('creada') === '1') {
      this.mostrarMensaje('Reserva creada correctamente.');
    }
    const usuario = this.auth.getUsuarioActual();
    if (!usuario) {
      this.cargando = false;
      return;
    }
    this.sub = this.cicloReserva.listarPorUsuario(usuario.id)
      .subscribe(reservas => {
        this.reservas = [...reservas].sort((a, b) =>
          `${b.fecha}${b.horaInicio}`.localeCompare(`${a.fecha}${a.horaInicio}`)
        );
        this.cargando = false;
      });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get reservasActivas(): Reserva[] {
    return this.reservas.filter(reserva => !this.enHistorial(reserva));
  }

  get historial(): Reserva[] {
    return this.reservas.filter(reserva => this.enHistorial(reserva));
  }

  enHistorial(reserva: Reserva): boolean {
    if (reserva.estado === EstadoReserva.Pendiente) { return false; }
    return this.cicloReserva.terminoOcurrido(reserva);
  }

  claseEstado(reserva: Reserva): string {
    return CONFIG_ESTADO[reserva.estado].clase;
  }

  etiquetaEstado(reserva: Reserva): string {
    return CONFIG_ESTADO[reserva.estado].etiqueta;
  }

  eliminarDelHistorial(reserva: Reserva): void {
    const usuario = this.auth.getUsuarioActual();
    if (!usuario) { return; }
    this.cicloReserva.eliminarDelHistorial(reserva.id, usuario.id).subscribe({
      next: () => this.mostrarMensaje('Reserva eliminada del historial.'),
      error: (error: Error) => this.mostrarMensaje(error.message, true)
    });
  }

  sePuedeGestionar(reserva: Reserva): boolean {
    return this.politica.evaluarModificacion(reserva).permitida;
  }

  motivoBloqueo(reserva: Reserva): string | undefined {
    return this.politica.evaluarModificacion(reserva).motivo;
  }

  solicitarCancelacion(reserva: Reserva): void {
    const resultado = this.politica.evaluarCancelacion(reserva);
    if (!resultado.permitida) {
      this.mostrarMensaje(resultado.motivo ?? 'No se puede cancelar la reserva.', true);
      return;
    }
    this.reservaACancelar = reserva;
  }

  cerrarConfirmacion(): void {
    this.reservaACancelar = null;
  }

  confirmarCancelacion(): void {
    if (!this.reservaACancelar) { return; }

    const usuario = this.auth.getUsuarioActual();
    if (!usuario) {
      this.mostrarMensaje('Debes iniciar sesión para cancelar una reserva.', true);
      return;
    }
    this.cicloReserva.cancelar(this.reservaACancelar.id, usuario.id)
      .subscribe({
        next: () => {
          this.reservaACancelar = null;
          this.mostrarMensaje('Reserva cancelada. El horario volvió a quedar disponible.');
        },
        error: (error: Error) => this.mostrarMensaje(error.message, true)
      });
  }

  porId(indice: number, reserva: Reserva): string {
    return reserva.id;
  }

  private mostrarMensaje(texto: string, esError = false): void {
    this.mensaje = texto;
    this.mensajeError = esError;
  }

}
