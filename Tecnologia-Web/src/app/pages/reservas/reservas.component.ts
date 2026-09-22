import { Component, OnInit } from '@angular/core';
import { ReservaService } from '../../services/reserva.service';
import { Reserva } from '../../models/reserva';
import { EstadoReserva } from '../../models/estado-reserva';

@Component({
  selector: 'app-reservas',
  templateUrl: './reservas.component.html',
  styleUrls: ['./reservas.component.css']
})
export class ReservasComponent implements OnInit {

  reservas: Reserva[] = [];
  readonly usuarioId = 'u1';   // provisorio hasta que exista login

  mensaje: string = '';
  tipoMensaje: 'exito' | 'error' = 'exito';

  // edición (HU-08)
  reservaEnEdicion: Reserva | null = null;
  editFecha: string = '';
  editHoraInicio: string = '';
  editHoraFin: string = '';
  horas: string[] = ['08:00','09:00','10:00','11:00','12:00','13:00',
                     '14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00'];

  constructor(public reservaService: ReservaService) { }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.reservas = this.reservaService.getReservasPorUsuario(this.usuarioId);
  }

  sePuedeCancelar(reserva: Reserva): boolean {
    return this.reservaService.sePuedeCancelar(reserva);
  }

  cancelar(reserva: Reserva): void {
    const ok = this.reservaService.cancelarReserva(reserva.id);
    if (ok) {
      this.notificar('Reserva cancelada.', 'exito');
    } else {
      this.notificar(
        'No se puede cancelar con menos de ' +
        this.reservaService.ANTICIPACION_MINIMA_HORAS + ' horas de anticipación.',
        'error'
      );
    }
    this.cargar();
  }

  editar(reserva: Reserva): void {
    this.reservaEnEdicion = reserva;
    this.editFecha = reserva.fecha;
    this.editHoraInicio = reserva.horaInicio;
    this.editHoraFin = reserva.horaFin;
  }

  cerrarEdicion(): void {
    this.reservaEnEdicion = null;
  }

  guardarEdicion(): void {
    if (this.reservaEnEdicion === null) {
      return;
    }
    if (!this.editFecha || !this.editHoraInicio || !this.editHoraFin) {
      this.notificar('Completa fecha y horario.', 'error');
      return;
    }
    if (this.editHoraFin <= this.editHoraInicio) {
      this.notificar('La hora de término debe ser mayor que la de inicio.', 'error');
      return;
    }

    const resultado = this.reservaService.modificarReserva(this.reservaEnEdicion.id, {
      fecha: this.editFecha,
      horaInicio: this.editHoraInicio,
      horaFin: this.editHoraFin
    });

    if (resultado === null) {
      this.notificar('El nuevo horario está ocupado. Elige otro.', 'error');
    } else {
      this.notificar('Reserva modificada.', 'exito');
      this.cerrarEdicion();
    }
    this.cargar();
  }

  private notificar(texto: string, tipo: 'exito' | 'error'): void {
    this.mensaje = texto;
    this.tipoMensaje = tipo;
  }
}