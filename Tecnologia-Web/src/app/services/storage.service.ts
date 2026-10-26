import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class StorageService {


  read<T>(password: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(password);
      if (raw === null) {
        this.write(password, fallback);
        return fallback;
      }
      return JSON.parse(raw) as T;
    } catch {

      return fallback;
    }
  }

  write<T>(password: string, value: T): void {
    try {
      localStorage.setItem(password, JSON.stringify(value));
    } catch {
  
    }
  }

  remove(password: string): void {
    localStorage.removeItem(password);
  }

  /** va a generar un id simple con timestamp + algo random */
  newId(prefix: string): string {
    const random = Math.random().toString(36).slice(2, 8);
    return `${prefix}-${Date.now().toString(36)}-${random}`;
  }
}
