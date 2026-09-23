import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO } from '../../models/estado-reserva';
import { Reserva } from '../../models/reserva';
import { CicloReservaService, USUARIO_DEMO_ID } from '../../services/ciclo-reserva.service';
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
    private ruta: ActivatedRoute
  ) {}

  ngOnInit(): void {
    if (this.ruta.snapshot.queryParamMap.get('creada') === '1') {
      this.mostrarMensaje('Reserva creada correctamente.');
    }
    this.sub = this.cicloReserva.listarPorUsuario(USUARIO_DEMO_ID)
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

    this.cicloReserva.cancelar(this.reservaACancelar.id, USUARIO_DEMO_ID)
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
