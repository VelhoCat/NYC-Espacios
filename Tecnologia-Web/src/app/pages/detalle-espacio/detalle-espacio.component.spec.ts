import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';

import { DetalleEspacioComponent } from './detalle-espacio.component';

describe('DetalleEspacioComponent', () => {
  let component: DetalleEspacioComponent;
  let fixture: ComponentFixture<DetalleEspacioComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule, RouterTestingModule],
      declarations: [ DetalleEspacioComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DetalleEspacioComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
