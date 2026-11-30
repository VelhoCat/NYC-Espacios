import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, delay, map, of, throwError } from 'rxjs';

import { SpaceFormData } from '../models/forms/space-form-data';
import { CoveredFilter, SpaceFiltersDto } from '../models/forms/space-filters';
import { Space } from '../models/space.model';
import { StorageService } from './storage.service';
import { SEED_SPACES } from './seed-data';
import { priceLevelFromRate } from '../models/price-level.enum';

const STORAGE_KEY = 'nyc_spaces';
const SEEDS_RESTORED_KEY = 'nyc_spaces_seeds_restored';

const LATENCY = 350;

@Injectable({ providedIn: 'root' })
export class SpaceService {


  private readonly spaces$ = new BehaviorSubject<Space[]>([]);

  constructor(private storage: StorageService) {
    // Conserva los espacios guardados y recupera una sola vez los datos iniciales
    // que una versión anterior pudo haber quitado del catálogo.
    const saved = this.storage.read<Space[]>(STORAGE_KEY, SEED_SPACES);
    const seedsRestored = localStorage.getItem(SEEDS_RESTORED_KEY) === '1';
    const spaces = seedsRestored
      ? saved
      : this.restoreMissingSeeds(saved);

    this.spaces$.next(spaces);
    if (!seedsRestored) {
      this.storage.write(STORAGE_KEY, spaces);
      localStorage.setItem(SEEDS_RESTORED_KEY, '1');
    }
  }

  private restoreMissingSeeds(saved: Space[]): Space[] {
    const savedIds = new Set(saved.map(space => space.id));
    return [
      ...saved,
      ...SEED_SPACES.filter(space => !savedIds.has(space.id))
    ];
  }


  list(): Observable<Space[]> {
    return this.spaces$.asObservable();
  }

  getSnapshot(id: number): Space | undefined {
    return this.spaces$.value.find(space => space.id === id);
  }

  getById(id: number, onlyEnabled = false): Observable<Space> {
    const found = this.spaces$.value.find(e => e.id === id &&
      (!onlyEnabled || e.enabled !== false));
    if (!found) {
      return throwError(() => new Error('Espacio no encontrado'));
    }
    return of(found).pipe(delay(LATENCY));
  }


  listFiltered(filters: SpaceFiltersDto): Observable<Space[]> {
    return this.list().pipe(
      map(spaces => spaces.filter(e => this.matchesFilters(e, filters)))
    );
  }


  private matchesFilters(e: Space, f: SpaceFiltersDto): boolean {
    if (e.enabled === false) { return false; }
    if (f.types.length && !f.types.includes(e.type)) { return false; }
    if (f.districts.length && !f.districts.includes(e.district)) { return false; }
    if (f.minCapacity && e.capacity < f.minCapacity) { return false; }
    if (f.covered === CoveredFilter.COVERED && !e.isCovered) { return false; }
    if (f.covered === CoveredFilter.OUTDOOR && e.isCovered) { return false; }
    if (f.priceLevels.length && !f.priceLevels.includes(e.priceLevel)) { return false; }
    if (f.services.length && !f.services.every(s => e.services.includes(s))) { return false; }
    return true;
  }

  create(dto: SpaceFormData): Observable<Space> {
    const newSpace: Space = {
      id: this.nextId(),
      name: dto.name,
      type: dto.type,
      district: dto.district,
      address: dto.address,
      capacity: Number(dto.capacity),
      isCovered: dto.isCovered,
      hourlyRate: Number(dto.hourlyRate),
      priceLevel: priceLevelFromRate(dto.hourlyRate),
      enabled: true,
      services: [...dto.services],
      description: dto.description,
      photoUrl: dto.photoUrl || 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=600',
      rules: dto.rules,
      openingTime: dto.openingTime,
      closingTime: dto.closingTime,
      createdAt: new Date().toISOString().slice(0, 10),
      availableDays: [...dto.availableDays]
    };
    const list = [newSpace, ...this.spaces$.value];
    this.save(list);
    return of(newSpace).pipe(delay(LATENCY));
  }

  /** Actualiza un espacio existente conservando su id y fecha de creación. */
  update(id: number, dto: SpaceFormData): Observable<Space> {
    const current = this.spaces$.value.find(e => e.id === id);
    if (!current) {
      return throwError(() => new Error('Espacio no encontrado'));
    }

    const updated: Space = {
      ...current,
      name: dto.name,
      type: dto.type,
      district: dto.district,
      address: dto.address,
      capacity: Number(dto.capacity),
      isCovered: dto.isCovered,
      hourlyRate: Number(dto.hourlyRate),
      priceLevel: priceLevelFromRate(dto.hourlyRate),
      services: [...dto.services],
      description: dto.description,
      photoUrl: dto.photoUrl,
      rules: dto.rules,
      openingTime: dto.openingTime,
      closingTime: dto.closingTime,
      availableDays: [...dto.availableDays]
    };

    this.save(this.spaces$.value.map(e => e.id === id ? updated : e));
    return of(updated).pipe(delay(LATENCY));
  }

  setEnabled(id: number, enabled: boolean): Observable<Space> {
    const current = this.spaces$.value.find(e => e.id === id);
    if (!current) {
      return throwError(() => new Error('Espacio no encontrado'));
    }
    const updated = { ...current, enabled };
    this.save(this.spaces$.value.map(e => e.id === id ? updated : e));
    return of(updated).pipe(delay(LATENCY));
  }

  /** Elimina el espacio y devuelve el espacio eliminado. */
  remove(id: number): Observable<Space> {
    const current = this.spaces$.value.find(e => e.id === id);
    if (!current) {
      return throwError(() => new Error('Espacio no encontrado'));
    }
    this.save(this.spaces$.value.filter(e => e.id !== id));
    return of(current).pipe(delay(LATENCY));
  }

  private nextId(): number {
    const ids = this.spaces$.value.map(e => e.id);
    return ids.length ? Math.max(...ids) + 1 : 1;
  }

  private save(list: Space[]): boolean {
    this.storage.write(STORAGE_KEY, list);
    this.spaces$.next(list);
    return true;
  }
}
