import { EstadoReserva } from './estado-reserva';

/** Datos utilizados en la creación y administración de una reserva. */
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
  /** Folio emitido cuando la municipalidad aprueba la reserva. */
  comprobante?: string;
  /** Reporte publicado por la municipalidad sobre esta reserva. */
  reporte?: string;
  fechaReporte?: string;
}

export const BLOQUES_HORARIOS: string[] = [
  '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00',
  '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'
];
