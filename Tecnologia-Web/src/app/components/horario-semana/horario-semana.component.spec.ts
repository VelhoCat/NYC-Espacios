import { AuthService } from '../../services/auth.service';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { BloqueHorario, HorarioSemanaComponent } from './horario-semana.component';

describe('HorarioSemanaComponent - selección de bloques', () => {
  let component: HorarioSemanaComponent;
  const celda = (horaInicio: string) => ({
    fecha: '2035-06-16',
    horaInicio,
    horaFin: `${String(Number(horaInicio.slice(0, 2)) + 1).padStart(2, '0')}:00`,
    ocupado: false,
    deshabilitado: false
  });

  beforeEach(() => {
    const reservas = {} as unknown as CicloReservaService;
    const auth = { getUsuarioActual: () => null } as unknown as AuthService;
    component = new HorarioSemanaComponent(reservas, auth);
    component.seleccionable = true;
  });

  it('reinicia la selección cuando se hace clic en un bloque con salto', () => {
    component.elegir(celda('09:00'));
    component.elegir(celda('11:00'));

    expect(component.seleccionHoras).toEqual(['11:00']);
    expect(component.aviso).toContain('consecutivos');
  });

  it('limita la selección a cuatro horas consecutivas', () => {
    component.elegir(celda('09:00'));
    component.elegir(celda('10:00'));
    component.elegir(celda('11:00'));
    component.elegir(celda('12:00'));
    component.elegir(celda('13:00'));

    expect(component.seleccionHoras).toEqual(['09:00', '10:00', '11:00', '12:00']);
    expect(component.aviso).toContain('Máximo 4');
  });

  it('emite el rango de inicio y fin al confirmar', () => {
    let rango: BloqueHorario | undefined;
    component.seleccionBloque.subscribe(valor => rango = valor);
    component.elegir(celda('09:00'));
    component.elegir(celda('10:00'));
    component.elegir(celda('11:00'));
    component.confirmarSeleccion();

    expect(rango).toEqual({ fecha: '2035-06-16', horaInicio: '09:00', horaFin: '12:00' });
  });
});
