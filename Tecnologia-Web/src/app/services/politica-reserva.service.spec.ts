import { TestBed } from '@angular/core/testing';

import { EstadoReserva } from '../models/estado-reserva';
import { Reserva } from '../models/reserva';
import { HORAS_MINIMAS_ANTICIPACION, PoliticaReservaService } from './politica-reserva.service';

describe('PoliticaReservaService', () => {
  let service: PoliticaReservaService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PoliticaReservaService);
  });

  function reservaEn(horas: number, ahora: Date): Reserva {
    const inicio = new Date(ahora.getTime() + horas * 3_600_000);
    const fechaLocal = new Date(inicio.getTime() - inicio.getTimezoneOffset() * 60_000);
    return {
      id: 'prueba',
      espacioId: 1,
      nombreEspacio: 'Espacio de prueba',
      fecha: fechaLocal.toISOString().slice(0, 10),
      horaInicio: fechaLocal.toISOString().slice(11, 16),
      horaFin: fechaLocal.toISOString().slice(11, 13) + ':59',
      estado: EstadoReserva.Pendiente,
      asistentes: 1,
      usuarioId: 'u1',
      fechaCreacion: ahora.toISOString()
    };
  }

  it('permite cancelar con el mínimo exacto de anticipación', () => {
    const ahora = new Date('2030-01-10T10:00:00');
    const resultado = service.evaluarCancelacion(
      reservaEn(HORAS_MINIMAS_ANTICIPACION, ahora),
      ahora
    );
    expect(resultado.permitida).toBeTrue();
  });

  it('rechaza una cancelación con menos de 24 horas', () => {
    const ahora = new Date('2030-01-10T10:00:00');
    const resultado = service.evaluarCancelacion(reservaEn(23, ahora), ahora);
    expect(resultado.permitida).toBeFalse();
  });

  it('rechaza estados cancelados', () => {
    const ahora = new Date('2030-01-10T10:00:00');
    const reserva = reservaEn(48, ahora);
    reserva.estado = EstadoReserva.Cancelada;
    expect(service.evaluarCancelacion(reserva, ahora).permitida).toBeFalse();
  });
});
