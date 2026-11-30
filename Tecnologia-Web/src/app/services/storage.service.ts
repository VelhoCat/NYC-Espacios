import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class StorageService {


  read<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) {
        this.write(key, fallback);
        return fallback;
      }
      return JSON.parse(raw) as T;
    } catch {

      return fallback;
    }
  }

  /** Guarda el valor; devuelve false si el navegador no lo permitió (p. ej. almacenamiento lleno). */
  write<T>(key: string, value: T): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  /** Borra la clave; devuelve true si existía. */
  remove(key: string): boolean {
    const existed = localStorage.getItem(key) !== null;
    localStorage.removeItem(key);
    return existed;
  }

  /** va a generar un id simple con timestamp + algo random */
  newId(prefix: string): string {
    const random = Math.random().toString(36).slice(2, 8);
    return `${prefix}-${Date.now().toString(36)}-${random}`;
  }
}
