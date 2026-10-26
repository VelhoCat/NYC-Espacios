import { Injectable } from '@angular/core';

import { EstadoReserva } from '../models/estado-reserva';
import { Reserva } from '../models/reserva';

export interface ResultadoPolitica {
  permitida: boolean;
  motivo?: string;
}

export const HORAS_MINIMAS_ANTICIPACION = 24;

@Injectable({ providedIn: 'root' })
export class PoliticaReservaService {

  evaluarCancelacion(reserva: Reserva, ahora = new Date()): ResultadoPolitica {
    return this.evaluarReglasGenerales(reserva, ahora);
  }

  evaluarModificacion(reserva: Reserva, ahora = new Date()): ResultadoPolitica {
    return this.evaluarReglasGenerales(reserva, ahora);
  }

  private evaluarReglasGenerales(reserva: Reserva, ahora: Date): ResultadoPolitica {
    const estadoVigente =
      reserva.estado === EstadoReserva.Pendiente ||
      reserva.estado === EstadoReserva.Confirmada;

    if (!estadoVigente) {
      return {
        permitida: false,
        motivo: 'El estado actual de la reserva no permite realizar esta acción.'
      };
    }

    const inicio = new Date(`${reserva.fecha}T${reserva.horaInicio}:00`);
    if (Number.isNaN(inicio.getTime())) {
      return { permitida: false, motivo: 'La fecha u hora de la reserva no es válida.' };
    }

    const horasRestantes = (inicio.getTime() - ahora.getTime()) / 3_600_000;
    if (horasRestantes <= 0) {
      return {
        permitida: false,
        motivo: 'No se puede modificar o cancelar una reserva que ya comenzó.'
      };
    }

    if (horasRestantes < HORAS_MINIMAS_ANTICIPACION) {
      return {
        permitida: false,
        motivo: `Se requieren al menos ${HORAS_MINIMAS_ANTICIPACION} horas de anticipación.`
      };
    }

    return { permitida: true };
  }
}
