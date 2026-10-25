import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Observable } from 'rxjs';

import { Espacio } from '../models/espacio.model';
import { EstadoReserva } from '../models/estado-reserva';
import { CicloReservaService, NuevaReserva } from './ciclo-reserva.service';
import { PoliticaReservaService } from './politica-reserva.service';

const USUARIO = 'usuario-prueba';
const FECHA_FUTURA = '2035-06-16';
const LUNES_FUTURO = '2035-06-18';

/** Solo los datos del espacio que usa la regla de días y horario (HU-14). */
const ESPACIO = { diasDisponibles: [1, 2, 3, 4, 5], horaApertura: '08:00', horaCierre: '22:00' } as Espacio;

describe('CicloReservaService - políticas del motor de reservas', () => {
  let service: CicloReservaService;

  beforeEach(() => {
    localStorage.removeItem('reservas');
    localStorage.removeItem('reservasDemoEventosV1');
    TestBed.configureTestingModule({});
    service = TestBed.inject(CicloReservaService);
  });

  afterEach(() => {
    localStorage.removeItem('reservas');
    localStorage.removeItem('reservasDemoEventosV1');
  });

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

  it('conserva la reserva ocupada y los dos eventos de demostración', async () => {
    const reservas = await firstValueFrom(service.listar());
    const confirmadas = reservas.filter(reserva => reserva.estado === EstadoReserva.Confirmada);

    expect(confirmadas.length).toBe(3);
    expect(confirmadas.some(reserva => reserva.id === 'res-demo-ocupada')).toBeTrue();
    expect(confirmadas.some(reserva =>
      reserva.id === 'res-demo-003' && reserva.proposito === 'Feria cultural comunitaria'
    )).toBeTrue();
  });

  it('agrega el nuevo evento a las reservas de demostración ya guardadas', async () => {
    const reservasPrevias = await firstValueFrom(service.listar());
    localStorage.setItem(
      'reservas',
      JSON.stringify(reservasPrevias.filter(reserva => reserva.id !== 'res-demo-003'))
    );
    localStorage.removeItem('reservasDemoEventosV1');

    const servicioActualizado = new CicloReservaService(TestBed.inject(PoliticaReservaService));
    const reservasActualizadas = await firstValueFrom(servicioActualizado.listar());

    expect(reservasActualizadas.some(reserva => reserva.id === 'res-demo-003')).toBeTrue();
  });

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

  it('rechaza un horario ocupado aunque la solicitud se envíe directamente', async () => {
    await firstValueFrom(service.crear(datos('10:00', '12:00'), 'otro-usuario'));

    const error = errorDe(service.crear(datos('10:00', '11:00'), USUARIO));
    expect(error?.message).toBe('El espacio ya está reservado en ese horario.');
    expect(service.validarDisponibilidad(900, FECHA_FUTURA, '10:00', '11:00', USUARIO))
      .toBe('El espacio ya está reservado en ese horario.');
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

  it('rechaza reservas en un día en que el espacio no abre', () => {
    // FECHA_FUTURA es sábado.
    const error = errorDe(service.crear(datos('10:00', '11:00'), USUARIO, ESPACIO));
    expect(error?.message).toContain('no recibe reservas ese día');
  });

  it('rechaza reservas fuera del horario del espacio', () => {
    const error = errorDe(service.crear(datos('21:00', '23:00', LUNES_FUTURO), USUARIO, ESPACIO));
    expect(error?.message).toContain('fuera de la apertura');
  });

  it('acepta reservas dentro del día y horario del espacio', async () => {
    const reserva = await firstValueFrom(service.crear(datos('10:00', '11:00', LUNES_FUTURO), USUARIO, ESPACIO));
    expect(reserva.estado).toBe(EstadoReserva.Pendiente);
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
