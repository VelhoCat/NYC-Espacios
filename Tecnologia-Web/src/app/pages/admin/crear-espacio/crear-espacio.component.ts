import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { DISTRITOS, Espacio, SERVICIOS } from '../../../models/espacio.model';
import { espacioVacio, FormularioEspacio } from '../../../models/formularios/formularioespacio';
import { NIVELES_PRECIO } from '../../../models/nivelprecio.enum';
import { ETIQUETA_TIPO_ESPACIO, TIPOS_ESPACIO } from '../../../models/tipoespacio.enum';
import { EspacioService } from '../../../services/espacio.service';


@Component({
  selector: 'app-crear-espacio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './crear-espacio.component.html',
  styleUrls: ['./crear-espacio.component.css']
})
export class CrearEspacioComponent implements OnInit, OnDestroy {

  formulario: FormularioEspacio = espacioVacio();

  tipos = TIPOS_ESPACIO;
  distritos = DISTRITOS;
  servicios = SERVICIOS;
  niveles = NIVELES_PRECIO;

  creando = false;
  exito = '';
  error = '';

  private espacios: Espacio[] = [];
  private sub?: Subscription;

  constructor(private espacioService: EspacioService) { }

  ngOnInit(): void {
    this.sub = this.espacioService.listar().subscribe(espacios => {
      this.espacios = espacios;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get espaciosCatalogo(): { nombre: string; tipo: string; ubicacion: string; capacidad: number; horario: string; tarifa: number }[] {
    return this.espacios.map(e => ({
      nombre: e.nombre,
      tipo: ETIQUETA_TIPO_ESPACIO[e.tipo],
      ubicacion: e.distrito,
      capacidad: e.capacidad,
      horario: e.horaApertura + ' - ' + e.horaCierre,
      tarifa: e.tarifaHora
    }));

  }

  /** Tamaño máximo de la fotografía: localStorage tiene ~5 MB en total. */
  private readonly TAMANO_MAX_FOTO = 1_000_000;

  onFotoSeleccionada(evento: Event): void {
    this.error = '';
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) {
      return;
    }

    if (!archivo.type.startsWith('image/')) {
      this.error = 'El archivo debe ser una imagen (jpg, png, webp...)';
      input.value = '';
      return;
    }
    if (archivo.size > this.TAMANO_MAX_FOTO) {
      this.error = 'La imagen no puede superar 1 MB';
      input.value = '';
      return;
    }

    const lector = new FileReader();
    lector.onload = () => this.formulario.urlFoto = lector.result as string;
    lector.readAsDataURL(archivo);
  }

  quitarFoto(): void {
    this.formulario.urlFoto = '';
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