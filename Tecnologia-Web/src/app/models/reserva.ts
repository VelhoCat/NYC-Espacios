import { EstadoReserva } from './estado-reserva';

/**
 * Contrato compartido provisional con el Lote 2.
 * Los campos de tarifa son opcionales porque las reservas antiguas del motor
 * todavía no los incluyen.
 */
export interface Reserva {
  id: string;
  espacioId: number;
  nombreEspacio: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado: EstadoReserva;
  asistentes: number;
  proposito?: string;
  usuarioId: string;
  fechaCreacion: string;
  tarifaHora?: number;
  costoTotal?: number;
  notaAdmin?: string;
  fechaActualizacion?: string;
  fechaCancelacion?: string;
}

export const BLOQUES_HORARIOS: string[] = [
  '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00',
  '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'
];
