import { AuthService } from '../../services/auth.service';
import { ReservationService } from '../../services/reservation.service';
import { TimeBlock, WeeklyScheduleComponent } from './weekly-schedule.component';

describe('HorarioSemanaComponent - selección de bloques', () => {
  let component: WeeklyScheduleComponent;
  const cell = (startTime: string) => ({
    date: '2035-06-16',
    startTime,
    endTime: `${String(Number(startTime.slice(0, 2)) + 1).padStart(2, '0')}:00`,
    busy: false,
    disabled: false
  });

  beforeEach(() => {
    const reservations = {} as unknown as ReservationService;
    const auth = { getCurrentUser: () => null } as unknown as AuthService;
    component = new WeeklyScheduleComponent(reservations, auth);
    component.selectable = true;
  });

  it('reinicia la selección cuando se hace clic en un bloque con salto', () => {
    component.pick(cell('09:00'));
    component.pick(cell('11:00'));

    expect(component.selectedHours).toEqual(['11:00']);
    expect(component.notice).toContain('consecutivos');
  });

  it('limita la selección a cuatro horas consecutivas', () => {
    component.pick(cell('09:00'));
    component.pick(cell('10:00'));
    component.pick(cell('11:00'));
    component.pick(cell('12:00'));
    component.pick(cell('13:00'));

    expect(component.selectedHours).toEqual(['09:00', '10:00', '11:00', '12:00']);
    expect(component.notice).toContain('Máximo 4');
  });

  it('emite el rango de inicio y fin al confirmar', () => {
    let range: TimeBlock | undefined;
    component.blockSelected.subscribe(value => range = value);
    component.pick(cell('09:00'));
    component.pick(cell('10:00'));
    component.pick(cell('11:00'));
    component.confirmSelection();

    expect(range).toEqual({ date: '2035-06-16', startTime: '09:00', endTime: '12:00' });
  });
});
