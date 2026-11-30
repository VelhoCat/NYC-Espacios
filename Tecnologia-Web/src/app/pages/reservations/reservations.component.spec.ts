import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { RouterTestingModule } from '@angular/router/testing';

import { SpacesSubnavComponent } from '../../components/spaces-subnav/spaces-subnav.component';
import { ReservationsComponent } from './reservations.component';
import { Reservation } from '../../models/reservation';
import { ReservationStatus } from '../../models/reservation-status';

describe('ReservasComponent', () => {
  let component: ReservationsComponent;
  let fixture: ComponentFixture<ReservationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule, RouterTestingModule, SpacesSubnavComponent],
      declarations: [ ReservationsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReservationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('calcula el resumen de reservas', () => {
    const base = { spaceId: 1, attendees: 10, userId: 'u1', createdAt: '' } as Partial<Reservation>;
    const reservation = (id: string, spaceName: string, date: string, start: string, end: string,
                         status: ReservationStatus, totalCost: number) =>
      ({ ...base, id, spaceName, date, startTime: start, endTime: end, status, totalCost } as Reservation);

    const now = new Date('2026-10-26T09:00:00');
    const stats = component.calculateStats([
      reservation('a', 'Plaza', '2026-10-28', '10:00', '12:00', ReservationStatus.Confirmed, 0),
      reservation('b', 'Plaza', '2026-11-02', '15:00', '16:30', ReservationStatus.Pending, 30),
      reservation('c', 'Salón', '2026-10-20', '18:00', '20:00', ReservationStatus.Confirmed, 80),
      reservation('d', 'Salón', '2026-11-05', '09:00', '10:00', ReservationStatus.Rejected, 40),
      reservation('e', 'Cancha', '2026-11-06', '09:00', '10:00', ReservationStatus.Cancelled, 25),
      reservation('f', 'Cancha', '2026-10-21', '11:00', '12:00', ReservationStatus.Ignored, 25)
    ], now);

    expect(stats.total).toBe(6);
    expect(stats.upcoming).toBe(2);              // a y b (c ya terminó; d, e y f no son válidas)
    expect(stats.nextDate).toBe('2026-10-28');
    expect(stats.daysUntilNext).toBe(2);
    expect(stats.hoursBooked).toBe(5.5);         // 2 + 1.5 + 2
    expect(stats.totalSpent).toBe(80);           // solo confirmadas
    expect(stats.favoriteSpace).toBe('Plaza');
    expect(stats.approvalRate).toBe(67);         // 2 confirmadas de 3 resueltas
    expect(stats.byStatus.find(s => s.status === ReservationStatus.Pending)?.count).toBe(1);
    expect(stats.byStatus.find(s => s.status === ReservationStatus.Ignored)?.count).toBe(1);   // sin respuesta
  });
});
