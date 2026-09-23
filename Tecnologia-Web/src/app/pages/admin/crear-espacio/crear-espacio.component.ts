import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { DISTRITOS, SERVICIOS } from '../../../models/espacio.model';
import { aEspacioCatalogo, espacioVacio, FormularioEspacio } from '../../../models/formularios/formularioespacio';
import { NIVELES_PRECIO } from '../../../models/nivelprecio.enum';
import { TIPOS_ESPACIO } from '../../../models/tipoespacio.enum';
import { CatalogoService, EspacioCatalogo } from '../../../services/catalogo.service';
import { EspacioService } from '../../../services/espacio.service';


@Component({
  selector: 'app-crear-espacio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './crear-espacio.component.html',
  styleUrls: ['./crear-espacio.component.css']
})
export class CrearEspacioComponent {

  /** parte vacia porque el ngModel lo va rellenando solo */
  formulario: FormularioEspacio = espacioVacio();

  tipos = TIPOS_ESPACIO;
  distritos = DISTRITOS;
  servicios = SERVICIOS;
  niveles = NIVELES_PRECIO;

  creando = false;
  exito = '';
  error = '';

  constructor(
    private espacioService: EspacioService,
    private catalogoService: CatalogoService
  ) { }

  get espaciosCatalogo(): EspacioCatalogo[] {
    return this.catalogoService.listar();
  }

  servicioMarcado(s: string): boolean {
    return this.formulario.servicios.includes(s);
  }

  alternarServicio(s: string): void {
    this.formulario.servicios = this.servicioMarcado(s)
      ? this.formulario.servicios.filter(x => x !== s)
      : [...this.formulario.servicios, s];
  }

  limpiar(): void {
    this.formulario = espacioVacio();
    this.exito = '';
    this.error = '';
  }

  crearEspacio(): void {
    this.exito = '';
    this.error = '';

    /** valido antes de llamar al service para no gastar la peticion si igual va a fallar */
    if (!this.formulario.nombre.trim()) {
      this.error = 'El nombre es obligatorio';
      return;
    }
    if (this.formulario.capacidad < 1) {
      this.error = 'La capacidad debe ser mayor que cero';
      return;
    }
    if (this.formulario.horaCierre <= this.formulario.horaApertura) {
      this.error = 'La hora de cierre debe ser posterior a la de apertura';
      return;
    }

    this.creando = true;
    this.espacioService.crear(this.formulario).subscribe({
      next: espacio => {
        this.catalogoService.agregar(aEspacioCatalogo(this.formulario));
        this.exito = `Espacio "${espacio.nombre}" creado`;
        this.formulario = espacioVacio();
        this.creando = false;
      },
      error: (e: Error) => {
        this.error = e.message;
        this.creando = false;
      }
    });
  }
}