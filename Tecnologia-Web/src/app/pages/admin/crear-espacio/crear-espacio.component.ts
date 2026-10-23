import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { DIAS_SEMANA, DISTRITOS, Espacio, SERVICIOS } from '../../../models/espacio.model';
import { espacioVacio, FormularioEspacio } from '../../../models/formularios/formularioespacio';
import { ETIQUETA_NIVEL_PRECIO, nivelPrecioDesdeTarifa, NIVELES_PRECIO } from '../../../models/nivelprecio.enum';
import { ETIQUETA_TIPO_ESPACIO, TIPOS_ESPACIO } from '../../../models/tipoespacio.enum';
import { EspacioService } from '../../../services/espacio.service';


/**
 * Apartado "Crear espacio" de administración.
 * El mismo formulario sirve para editar: la ruta /admin/crear-espacio/:id
 * carga el espacio por parámetro (HU: llamar por parámetro).
 */
@Component({
  selector: 'app-crear-espacio',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './crear-espacio.component.html',
  styleUrls: ['./crear-espacio.component.css']
})
export class CrearEspacioComponent implements OnInit, OnDestroy {

  formulario: FormularioEspacio = espacioVacio();

  tipos = TIPOS_ESPACIO;
  distritos = DISTRITOS;
  servicios = SERVICIOS;
  niveles = NIVELES_PRECIO;
  dias = DIAS_SEMANA;

  guardando = false;
  exito = '';
  error = '';

  /** id del espacio en edición (viene por parámetro de ruta); null = creando. */
  editandoId: number | null = null;

  private sub?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private espacioService: EspacioService
  ) { }

  ngOnInit(): void {
    this.sub = this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id === null) {
        this.editandoId = null;
        this.formulario = espacioVacio();
        return;
      }
      this.cargarParaEditar(Number(id));
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private cargarParaEditar(id: number): void {
    this.espacioService.obtenerPorId(id).subscribe({
      next: espacio => {
        this.editandoId = espacio.id;
        this.formulario = this.aFormulario(espacio);
      },
      error: (e: Error) => {
        this.error = e.message;
        this.editandoId = null;
      }
    });
  }

  private aFormulario(espacio: Espacio): FormularioEspacio {
    return {
      nombre: espacio.nombre,
      tipo: espacio.tipo,
      distrito: espacio.distrito,
      direccion: espacio.direccion ?? '',
      capacidad: espacio.capacidad,
      esCubierto: espacio.esCubierto,
      tarifaHora: espacio.tarifaHora,
      nivelPrecio: nivelPrecioDesdeTarifa(espacio.tarifaHora),
      servicios: [...espacio.servicios],
      descripcion: espacio.descripcion ?? '',
      urlFoto: espacio.urlFoto ?? '',
      reglas: espacio.reglas ?? '',
      horaApertura: espacio.horaApertura,
      horaCierre: espacio.horaCierre,
      diasDisponibles: [...(espacio.diasDisponibles ?? [1, 2, 3, 4, 5])]
    };
  }

  // ───── Vista previa ─────

  get etiquetaTipoSeleccionado(): string {
    return ETIQUETA_TIPO_ESPACIO[this.formulario.tipo];
  }

  get etiquetaNivelPrecio(): string {
    return ETIQUETA_NIVEL_PRECIO[nivelPrecioDesdeTarifa(this.formulario.tarifaHora)];
  }

  recalcularNivelPrecio(): void {
    this.formulario.nivelPrecio = nivelPrecioDesdeTarifa(this.formulario.tarifaHora);
  }

  get resumenDias(): string {
    const elegidos = this.dias.filter(d => this.formulario.diasDisponibles.includes(d.valor));
    if (elegidos.length === 0) { return 'Sin días disponibles'; }
    if (elegidos.length === 5) { return 'Lunes a viernes'; }
    return elegidos.map(d => d.corto).join(' · ');
  }

  // ───── Días y servicios (pastillas) ─────

  diaMarcado(valor: number): boolean {
    return this.formulario.diasDisponibles.includes(valor);
  }

  alternarDia(valor: number): void {
    this.formulario.diasDisponibles = this.diaMarcado(valor)
      ? this.formulario.diasDisponibles.filter(d => d !== valor)
      : [...this.formulario.diasDisponibles, valor].sort();
  }

  servicioMarcado(s: string): boolean {
    return this.formulario.servicios.includes(s);
  }

  alternarServicio(s: string): void {
    this.formulario.servicios = this.servicioMarcado(s)
      ? this.formulario.servicios.filter(x => x !== s)
      : [...this.formulario.servicios, s];
  }

  // ───── Fotografía ─────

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

  // ───── Acciones ─────

  limpiar(): void {
    this.formulario = espacioVacio();
    this.exito = '';
    this.error = '';
  }

  cancelarEdicion(): void {
    this.router.navigate(['/admin/espacios']);
  }

  /** Crea o actualiza según haya o no un espacio en edición. */
  guardarEspacio(): void {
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
    if (this.formulario.diasDisponibles.length === 0) {
      this.error = 'Debes elegir al menos un día disponible';
      return;
    }
    if (this.formulario.horaCierre <= this.formulario.horaApertura) {
      this.error = 'La hora de cierre debe ser posterior a la de apertura';
      return;
    }

    this.recalcularNivelPrecio();
    const eraEdicion = this.editandoId !== null;
    this.guardando = true;
    const peticion = this.editandoId === null
      ? this.espacioService.crear(this.formulario)
      : this.espacioService.actualizar(this.editandoId, this.formulario);

    peticion.subscribe({
      next: espacio => {
        this.exito = this.editandoId === null
          ? `Espacio "${espacio.nombre}" creado. Ya aparece en el catálogo y en Gestionar espacios.`
          : `Espacio "${espacio.nombre}" actualizado.`;
        if (!eraEdicion) {
          this.formulario = espacioVacio();
          this.guardando = false;
          return;
        }
        this.guardando = false;
        this.router.navigate(['/admin/espacios']);
      },
      error: (e: Error) => {
        this.error = e.message;
        this.guardando = false;
      }
    });
  }
}
