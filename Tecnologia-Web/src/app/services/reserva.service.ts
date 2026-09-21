import { Injectable } from '@angular/core';
import { Reserva } from '../models/reserva';
import { CrearReservaDto } from '../models/crear-reserva-dto';
import { EstadoReserva } from '../models/estado-reserva';

@Injectable({
  providedIn: 'root'
})
export class ReservaService {

  private readonly LLAVE = 'reservas';

  constructor() { }

  getReservas(): Reserva[] {
    const texto = localStorage.getItem(this.LLAVE);
    if (texto === null) {
      return [];
    }
    return JSON.parse(texto);
  }

  crearReserva(dto: CrearReservaDto): Reserva | null {   // NUEVO: "| null" en el retorno

    // NUEVO: el guardia, primera línea del método
    if (this.hayChoque(dto)) {
      return null;   // horario ocupado: no se crea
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

  // NUEVO: método completo, entre crearReserva y guardarReservas
  private hayChoque(candidata: CrearReservaDto): boolean {
    return this.getReservas().some(existente =>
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