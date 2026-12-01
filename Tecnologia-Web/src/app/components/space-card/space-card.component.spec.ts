import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Space } from '../../models/space.model';
import { PriceLevel } from '../../models/price-level.enum';
import { SpaceType } from '../../models/space-type.enum';
import { SpaceCardComponent } from './space-card.component';

const SPACE: Space = {
  id: 7,
  name: 'Salón de prueba',
  type: SpaceType.COMMUNITY_HALL,
  district: 'Queens',
  capacity: 80,
  isCovered: true,
  hourlyRate: 25,
  priceLevel: PriceLevel.MEDIUM,
  services: [],
  openingTime: '08:00',
  closingTime: '20:00',
  createdAt: '2026-01-01'
};

describe('TarjetaEspacioComponent', () => {
  let fixture: ComponentFixture<SpaceCardComponent>;
  let component: SpaceCardComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SpaceCardComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(SpaceCardComponent);
    component = fixture.componentInstance;
    component.space = SPACE;          // @Input
    fixture.detectChanges();
  });

  it('muestra los datos del espacio recibido por @Input', () => {
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Salón de prueba');
    expect(text).toContain('Hasta 80 personas');
    expect(text).toContain('$25/h');
  });

  it('emite el espacio por @Output al pulsar Reservar', () => {
    let chosen: Space | undefined;
    component.reserve.subscribe((space: Space) => chosen = space);

    fixture.nativeElement.querySelector('.boton-reservar').click();

    expect(chosen).toBe(SPACE);
  });

  it('cambia el texto del botón cuando su horario está abierto (@Input selected)', () => {
    component.selected = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.boton-reservar').textContent).toContain('Cerrar horario');
  });
});
