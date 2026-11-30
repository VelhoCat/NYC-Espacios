import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO, EstadoReserva } from '../../models/estado-reserva';
import { Reserva } from '../../models/reserva';
import { CicloReservaService } from '../../services/ciclo-reserva.service';

@Component({
  selector: 'app-admin',
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit, OnDestroy {

  reservas: Reserva[] = [];
  mensaje = '';
  rechazoId: string | null = null;
  motivoRechazo = '';
  errorRechazo = '';
  readonly configEstado = CONFIG_ESTADO;

  private suscripcion?: Subscription;

  constructor(private cicloReserva: CicloReservaService) { }

  ngOnInit(): void {
    this.suscripcion = this.cicloReserva.listar()
      .subscribe(reservas => this.reservas = reservas);
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  get pendientes(): Reserva[] {
    return this.reservas.filter(reserva => reserva.estado === EstadoReserva.Pendiente);
  }

  get resueltas(): Reserva[] {
    return this.reservas.filter(reserva => reserva.estado !== EstadoReserva.Pendiente);
  }

  aprobar(reserva: Reserva): void {
    this.cicloReserva.aprobar(reserva.id).subscribe({
      next: aprobada => this.mensaje = `Reserva de ${aprobada.nombreEspacio} aprobada.`,
      error: (error: Error) => this.mensaje = error.message
    });
  }

  iniciarRechazo(reserva: Reserva): string {
    this.rechazoId = reserva.id;
    this.motivoRechazo = '';
    this.errorRechazo = '';
    return reserva.id;
  }

  cancelarRechazo(): boolean {
    this.rechazoId = null;
    this.motivoRechazo = '';
    this.errorRechazo = '';
    return true;
  }

  confirmarRechazo(reserva: Reserva): boolean {
    const motivo = this.motivoRechazo.trim();
    if (!motivo) {
      this.errorRechazo = 'Escribe el motivo del rechazo: el ciudadano lo verá en su aviso.';
      return false;
    }
    this.errorRechazo = '';
    this.cicloReserva.rechazar(reserva.id, motivo).subscribe({
      next: rechazada => {
        this.cancelarRechazo();
        this.mensaje = `Reserva de ${rechazada.nombreEspacio} rechazada y motivo enviado al ciudadano.`;
      },
      error: (error: Error) => {
        this.errorRechazo = error.message;
        this.mensaje = error.message;
      }
    });
    return true;
  }
}
