import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, delay, map, of, throwError } from 'rxjs';

import { FormularioEspacio } from '../models/formularios/formularioespacio';
import { FiltroCubierto, FiltrosEspacioDTO } from '../models/formularios/filtrosespacio';
import { Espacio } from '../models/espacio.model';
import { AlmacenamientoService } from './almacenamiento.service';
import { ESPACIOS_SEMILLA } from './datos_semilla';
import { nivelPrecioDesdeTarifa } from '../models/nivelprecio.enum';

const CLAVE = 'nyc_espacios';
const CLAVE_SEMILLAS_RESTAURADAS = 'nyc_espacios_semillas_restauradas';

const LATENCIA = 350;

@Injectable({ providedIn: 'root' })
export class EspacioService {


  private readonly espacios$ = new BehaviorSubject<Espacio[]>([]);

  constructor(private almacenamiento: AlmacenamientoService) {
    // Conserva los espacios guardados y recupera una sola vez los datos iniciales
    // que una versión anterior pudo haber quitado del catálogo.
    const guardados = this.almacenamiento.leer<Espacio[]>(CLAVE, ESPACIOS_SEMILLA);
    const semillasRestauradas = localStorage.getItem(CLAVE_SEMILLAS_RESTAURADAS) === '1';
    const espacios = semillasRestauradas
      ? guardados
      : this.restaurarSemillasFaltantes(guardados);

    this.espacios$.next(espacios);
    if (!semillasRestauradas) {
      this.almacenamiento.escribir(CLAVE, espacios);
      localStorage.setItem(CLAVE_SEMILLAS_RESTAURADAS, '1');
    }
  }

  private restaurarSemillasFaltantes(guardados: Espacio[]): Espacio[] {
    const idsGuardados = new Set(guardados.map(espacio => espacio.id));
    return [
      ...guardados,
      ...ESPACIOS_SEMILLA.filter(espacio => !idsGuardados.has(espacio.id))
    ];
  }


  listar(): Observable<Espacio[]> {
    return this.espacios$.asObservable();
  }

  obtenerPorId(id: number, soloHabilitados = false): Observable<Espacio> {
    const encontrado = this.espacios$.value.find(e => e.id === id &&
      (!soloHabilitados || e.habilitado !== false));
    if (!encontrado) {
      return throwError(() => new Error('Espacio no encontrado'));
    }
    return of(encontrado).pipe(delay(LATENCIA));
  }


  listarFiltrados(filtros: FiltrosEspacioDTO): Observable<Espacio[]> {
    return this.listar().pipe(
      map(espacios => espacios.filter(e => this.cumpleFiltros(e, filtros)))
    );
  }


  private cumpleFiltros(e: Espacio, f: FiltrosEspacioDTO): boolean {
    if (e.habilitado === false) { return false; }
    if (f.tipos.length && !f.tipos.includes(e.tipo)) { return false; }
    if (f.distritos.length && !f.distritos.includes(e.distrito)) { return false; }
    if (f.capacidadMinima && e.capacidad < f.capacidadMinima) { return false; }
    if (f.cubierto === FiltroCubierto.CUBIERTO && !e.esCubierto) { return false; }
    if (f.cubierto === FiltroCubierto.AIRE_LIBRE && e.esCubierto) { return false; }
    if (f.nivelesPrecio.length && !f.nivelesPrecio.includes(e.nivelPrecio)) { return false; }
    if (f.servicios.length && !f.servicios.every(s => e.servicios.includes(s))) { return false; }
    return true;
  }

  crear(dto: FormularioEspacio): Observable<Espacio> {
    const nuevo: Espacio = {
      id: this.siguienteId(),
      nombre: dto.nombre,
      tipo: dto.tipo,
      distrito: dto.distrito,
      direccion: dto.direccion,
      capacidad: Number(dto.capacidad),
      esCubierto: dto.esCubierto,
      tarifaHora: Number(dto.tarifaHora),
      nivelPrecio: nivelPrecioDesdeTarifa(dto.tarifaHora),
      habilitado: true,
      servicios: [...dto.servicios],
      descripcion: dto.descripcion,
      urlFoto: dto.urlFoto || 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=600',
      reglas: dto.reglas,
      horaApertura: dto.horaApertura,
      horaCierre: dto.horaCierre,
      fechaCreacion: new Date().toISOString().slice(0, 10),
      diasDisponibles: [...dto.diasDisponibles]
    };
    const lista = [nuevo, ...this.espacios$.value];
    this.guardar(lista);
    return of(nuevo).pipe(delay(LATENCIA));
  }

  /** Actualiza un espacio existente conservando su id y fecha de creación. */
  actualizar(id: number, dto: FormularioEspacio): Observable<Espacio> {
    const actual = this.espacios$.value.find(e => e.id === id);
    if (!actual) {
      return throwError(() => new Error('Espacio no encontrado'));
    }

    const actualizado: Espacio = {
      ...actual,
      nombre: dto.nombre,
      tipo: dto.tipo,
      distrito: dto.distrito,
      direccion: dto.direccion,
      capacidad: Number(dto.capacidad),
      esCubierto: dto.esCubierto,
      tarifaHora: Number(dto.tarifaHora),
      nivelPrecio: nivelPrecioDesdeTarifa(dto.tarifaHora),
      servicios: [...dto.servicios],
      descripcion: dto.descripcion,
      urlFoto: dto.urlFoto,
      reglas: dto.reglas,
      horaApertura: dto.horaApertura,
      horaCierre: dto.horaCierre,
      diasDisponibles: [...dto.diasDisponibles]
    };

    this.guardar(this.espacios$.value.map(e => e.id === id ? actualizado : e));
    return of(actualizado).pipe(delay(LATENCIA));
  }

  cambiarHabilitado(id: number, habilitado: boolean): Observable<Espacio> {
    const actual = this.espacios$.value.find(e => e.id === id);
    if (!actual) {
      return throwError(() => new Error('Espacio no encontrado'));
    }
    const actualizado = { ...actual, habilitado };
    this.guardar(this.espacios$.value.map(e => e.id === id ? actualizado : e));
    return of(actualizado).pipe(delay(LATENCIA));
  }

  eliminar(id: number): Observable<void> {
    this.guardar(this.espacios$.value.filter(e => e.id !== id));
    return of(void 0).pipe(delay(LATENCIA));
  }

  private siguienteId(): number {
    const ids = this.espacios$.value.map(e => e.id);
    return ids.length ? Math.max(...ids) + 1 : 1;
  }

  private guardar(lista: Espacio[]): void {
    this.almacenamiento.escribir(CLAVE, lista);
    this.espacios$.next(lista);
  }
}
