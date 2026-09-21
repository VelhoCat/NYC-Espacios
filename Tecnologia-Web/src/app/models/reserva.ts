import { EstadoReserva } from './estado-reserva';

export interface Reserva {
  id: string;
  espacioId: string;
  nombreEspacio: string;
  fecha: string;        // ej: '2026-09-25'
  bloque: string;       // ej: '09:00 - 10:00'
  estado: EstadoReserva;
  cantidadPersonas: number;
  proposito?: string;
  usuarioId: string;
  fechaCreacion: string;
}