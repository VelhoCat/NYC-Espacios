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

  rechazar(reserva: Reserva): void {
    this.cicloReserva.rechazar(reserva.id, 'No cumple los requisitos municipales.').subscribe({
      next: rechazada => this.mensaje = `Reserva de ${rechazada.nombreEspacio} rechazada.`,
      error: (error: Error) => this.mensaje = error.message
    });
  }
}
