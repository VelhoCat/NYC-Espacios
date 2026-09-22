import { Injectable } from '@angular/core';
import { Reserva } from '../models/reserva';
import { CrearReservaDto } from '../models/crear-reserva-dto';
import { EstadoReserva } from '../models/estado-reserva';

@Injectable({
  providedIn: 'root'
})
export class ReservaService {

  private readonly LLAVE = 'reservas';

  // Política de anticipación mínima (HU-10). Confirmar cifra con el equipo.
  readonly ANTICIPACION_MINIMA_HORAS = 24;

  constructor() { }

  getReservas(): Reserva[] {
    const texto = localStorage.getItem(this.LLAVE);
    if (texto === null) {
      return [];
    }
    return JSON.parse(texto);
  }

  getReservasPorUsuario(usuarioId: string): Reserva[] {
    return this.getReservas().filter(r => r.usuarioId === usuarioId);
  }

  crearReserva(dto: CrearReservaDto): Reserva | null {
    if (this.hayChoque(dto)) {
      return null;
    }

    const reservas = this.getReservas();

    const nueva: Reserva = {
      ...dto,
      id: Date.now().toString(),
      estado: EstadoReserva.Pendiente,
      fechaCreacion: new Date().toISOString()
    };

    reservas.push(nueva);
    this.guardarReservas(reservas);
    return nueva;
  }

  sePuedeCancelar(reserva: Reserva): boolean {
    if (reserva.estado === EstadoReserva.Cancelada) {
      return false;
    }
    const inicio = new Date(reserva.fecha + 'T' + reserva.horaInicio + ':00');
    const horasRestantes = (inicio.getTime() - Date.now()) / 3600000;
    return horasRestantes >= this.ANTICIPACION_MINIMA_HORAS;
  }

  cancelarReserva(id: string): boolean {
    const reservas = this.getReservas();
    const reserva = reservas.find(r => r.id === id);
    if (!reserva || !this.sePuedeCancelar(reserva)) {
      return false;
    }
    reserva.estado = EstadoReserva.Cancelada;
    this.guardarReservas(reservas);
    return true;
  }

  modificarReserva(
    id: string,
    cambios: { fecha: string; horaInicio: string; horaFin: string }
  ): Reserva | null {
    const reservas = this.getReservas();
    const reserva = reservas.find(r => r.id === id);
    if (!reserva) {
      return null;
    }
    const candidata = { ...reserva, ...cambios };
    if (this.hayChoque(candidata, id)) {
      return null;
    }
    reserva.fecha = cambios.fecha;
    reserva.horaInicio = cambios.horaInicio;
    reserva.horaFin = cambios.horaFin;
    this.guardarReservas(reservas);
    return reserva;
  }

  private hayChoque(candidata: CrearReservaDto, idExcluida?: string): boolean {
    return this.getReservas().some(existente =>
      existente.id !== idExcluida &&
      existente.espacioId === candidata.espacioId &&
      existente.fecha === candidata.fecha &&
      existente.estado !== EstadoReserva.Cancelada &&
      candidata.horaInicio < existente.horaFin &&
      existente.horaInicio < candidata.horaFin
    );
  }

  private guardarReservas(reservas: Reserva[]): void {
    const texto = JSON.stringify(reservas);
    localStorage.setItem(this.LLAVE, texto);
  }
}