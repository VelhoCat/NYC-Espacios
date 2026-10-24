import { Injectable } from '@angular/core';
import { Usuario } from '../models/usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly LLAVE = 'usuarioActual';
  private readonly LLAVE_NOMBRES = 'nombresUsuarios';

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
    const nombreGuardado = this.leerNombres()[encontrado.id];
    const usuario = nombreGuardado
      ? { ...encontrado, nombre: nombreGuardado }
      : encontrado;
    localStorage.setItem(this.LLAVE, JSON.stringify(usuario));
    return usuario;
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

  /**
   * Actualiza los datos editables del perfil (nombre y, opcionalmente, la clave).
   * Sin backend, el cambio vive en la lista simulada y en la sesión guardada.
   */
  actualizarPerfil(nombre: string, nuevaClave?: string): Usuario | null {
    const actual = this.getUsuarioActual();
    if (actual === null || !nombre.trim()) {
      return null;
    }

    const actualizado: Usuario = {
      ...actual,
      nombre: nombre.trim(),
      clave: nuevaClave?.trim() ? nuevaClave.trim() : actual.clave
    };

    this.usuarios = this.usuarios.map(u => u.id === actualizado.id ? actualizado : u);
    const nombres = this.leerNombres();
    nombres[actualizado.id] = actualizado.nombre;
    localStorage.setItem(this.LLAVE_NOMBRES, JSON.stringify(nombres));
    localStorage.setItem(this.LLAVE, JSON.stringify(actualizado));
    return actualizado;
  }

  private leerNombres(): Record<string, string> {
    const texto = localStorage.getItem(this.LLAVE_NOMBRES);
    if (texto === null) {
      return {};
    }

    const nombres: unknown = JSON.parse(texto);
    if (nombres === null || typeof nombres !== 'object' || Array.isArray(nombres)) {
      throw new Error('No se pudieron leer los nombres de perfil guardados.');
    }
    if (!Object.entries(nombres).every(([id, nombre]) => id.length > 0 && typeof nombre === 'string')) {
      throw new Error('Los nombres de perfil guardados no tienen un formato válido.');
    }

    return nombres as Record<string, string>;
  }
}
