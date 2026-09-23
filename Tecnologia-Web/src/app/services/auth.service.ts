import { Injectable } from '@angular/core';
import { Usuario } from '../models/usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly LLAVE = 'usuarioActual';

  /** Usuarios simulados: en esta etapa del curso no hay backend */
  private usuarios: Usuario[] = [
    { id: 'u1', nombre: 'Juan Vecino', correo: 'ciudadano@nyc.gov', clave: '1234', rol: 'Ciudadano' },
    { id: 'a1', nombre: 'Ana Municipal', correo: 'admin@nyc.gov', clave: 'admin1234', rol: 'Administrador' }
  ];

  login(correo: string, clave: string): Usuario | null {
    const encontrado = this.usuarios.find(u => u.correo === correo && u.clave === clave);
    if (!encontrado) {
      return null;
    }
    localStorage.setItem(this.LLAVE, JSON.stringify(encontrado));
    return encontrado;
  }

  logout(): void {
    localStorage.removeItem(this.LLAVE);
  }

  getUsuarioActual(): Usuario | null {
    const texto = localStorage.getItem(this.LLAVE);
    return texto === null ? null : JSON.parse(texto);
  }

  estaLogueado(): boolean {
    return this.getUsuarioActual() !== null;
  }

  esAdmin(): boolean {
    return this.getUsuarioActual()?.rol === 'Administrador';
  }
}
