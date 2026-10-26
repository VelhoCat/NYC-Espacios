import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AlmacenamientoService {


  leer<T>(clave: string, porDefecto: T): T {
    try {
      const crudo = localStorage.getItem(clave);
      if (crudo === null) {
        this.escribir(clave, porDefecto);
        return porDefecto;
      }
      return JSON.parse(crudo) as T;
    } catch {

      return porDefecto;
    }
  }

  escribir<T>(clave: string, valor: T): void {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch {
  
    }
  }

  borrar(clave: string): void {
    localStorage.removeItem(clave);
  }

  /** va a generar un id simple con timestamp + algo random */
  nuevoId(prefijo: string): string {
    const aleatorio = Math.random().toString(36).slice(2, 8);
    return `${prefijo}-${Date.now().toString(36)}-${aleatorio}`;
  }
}
