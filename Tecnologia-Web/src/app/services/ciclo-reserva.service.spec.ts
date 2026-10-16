import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Observable } from 'rxjs';

import { EstadoReserva } from '../models/estado-reserva';
import { CicloReservaService, NuevaReserva } from './ciclo-reserva.service';

const USUARIO = 'usuario-prueba';
const FECHA_FUTURA = '2035-06-16';

describe('CicloReservaService - políticas del motor de reservas', () => {
  let service: CicloReservaService;

  beforeEach(() => {
    localStorage.removeItem('reservas');
    TestBed.configureTestingModule({});
    service = TestBed.inject(CicloReservaService);
  });

  afterEach(() => localStorage.removeItem('reservas'));

  function datos(horaInicio: string, horaFin: string, fecha = FECHA_FUTURA): NuevaReserva {
    return {
      espacioId: 900,
      nombreEspacio: 'Espacio de prueba',
      fecha,
      horaInicio,
      horaFin,
      asistentes: 10,
      tarifaHora: 20
    };
  }

  async function crear(horaInicio: string, horaFin: string) {
    return firstValueFrom(service.crear(datos(horaInicio, horaFin), USUARIO));
  }

  function errorDe(observable: Observable<unknown>): Error | undefined {
    let error: Error | undefined;
    observable.subscribe({ error: (e: Error) => error = e });
    return error;
  }

  it('rechaza una reserva de más de cuatro horas', () => {
    const error = errorDe(service.crear(datos('09:00', '14:00'), USUARIO));
    expect(error?.message).toContain('máximo 4 horas');
  });

  it('rechaza reservas con menos de 24 horas de anticipación', () => {
    const inicio = new Date(Date.now() + 23 * 60 * 60 * 1000);
    const fechaLocal = new Date(inicio.getTime() - inicio.getTimezoneOffset() * 60_000)
      .toISOString().slice(0, 10);
    const horaLocal = String(inicio.getHours()).padStart(2, '0') + ':00';
    const error = errorDe(service.crear(datos(horaLocal, `${String(inicio.getHours() + 1).padStart(2, '0')}:00`, fechaLocal), USUARIO));
    expect(error?.message).toContain('24 horas');
  });

  it('exige cuatro horas entre reservas propias y permite exactamente cuatro', async () => {
    await crear('09:00', '10:00');
    const error = errorDe(service.crear(datos('13:00', '14:00'), USUARIO));
    expect(error?.message).toContain('separación de al menos 4 horas');

    const permitida = await crear('14:00', '15:00');
    expect(permitida.estado).toBe(EstadoReserva.Pendiente);
  });

  it('aplica el máximo de cuatro horas también al modificar', async () => {
    const reserva = await crear('09:00', '10:00');
    const error = errorDe(service.modificar(reserva.id, USUARIO, {
      fecha: FECHA_FUTURA,
      horaInicio: '09:00',
      horaFin: '14:00'
    }));
    expect(error?.message).toContain('máximo 4 horas');
  });

  it('aplica la separación de cuatro horas también al modificar', async () => {
    await crear('09:00', '10:00');
    const segunda = await crear('14:00', '15:00');
    const error = errorDe(service.modificar(segunda.id, USUARIO, {
      fecha: FECHA_FUTURA,
      horaInicio: '13:00',
      horaFin: '14:00'
    }));
    expect(error?.message).toContain('separación de al menos 4 horas');
  });

  it('genera comprobante al aprobar y permite publicar un reporte', async () => {
    const reserva = await crear('09:00', '10:00');
    const confirmada = await firstValueFrom(service.aprobar(reserva.id));
    expect(confirmada.estado).toBe(EstadoReserva.Confirmada);
    expect(confirmada.comprobante).toMatch(/^NYC-\d{4}-\d{4}$/);

    const reportada = await firstValueFrom(service.publicarReporte(reserva.id, 'Actividad revisada.'));
    expect(reportada.reporte).toBe('Actividad revisada.');
    expect(reportada.fechaReporte).toBeTruthy();
  });
});
