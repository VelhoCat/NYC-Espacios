import { Injectable } from '@angular/core';
import { Usuario } from '../models/usuario';
import { AlmacenamientoService } from './almacenamiento.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly LLAVE = 'usuarioActual';
  private readonly LLAVE_NOMBRES = 'nombresUsuarios';
  private readonly LLAVE_REGISTRADOS = 'usuariosCiudadanos';

  /** Usuarios simulados: en esta etapa del curso no hay backend. */
  private usuarios: Usuario[] = [
    { id: 'u1', nombre: 'Juan Vecino', correo: 'ciudadano@nyc.gov', clave: '1234', rol: 'Ciudadano' },
    { id: 'a1', nombre: 'Ana Municipal', correo: 'admin@nyc.gov', clave: 'admin1234', rol: 'Administrador' }
  ];

  constructor(private almacenamiento: AlmacenamientoService) {}

  registrarCiudadano(nombre: string, correo: string, clave: string): Usuario {
    const nombreLimpio = nombre.trim();
    const correoLimpio = correo.trim().toLowerCase();
    if (!nombreLimpio || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
      throw new Error('Ingresa un nombre y un correo válido.');
    }
    if (clave.length < 8) {
      throw new Error('La contraseña debe tener al menos 8 caracteres.');
    }

    const registrados = this.leerRegistrados();
    if ([...this.usuarios, ...registrados].some(u => u.correo.toLowerCase() === correoLimpio)) {
      throw new Error('Ya existe una cuenta con ese correo.');
    }

    const usuario: Usuario = {
      id: this.almacenamiento.nuevoId('u'),
      nombre: nombreLimpio,
      correo: correoLimpio,
      clave,
      rol: 'Ciudadano'
    };
    localStorage.setItem(this.LLAVE_REGISTRADOS, JSON.stringify([...registrados, usuario]));
    return usuario;
  }

  login(correo: string, clave: string): Usuario | null {
    const correoLimpio = correo.trim().toLowerCase();
    const encontrado = [...this.usuarios, ...this.leerRegistrados()]
      .find(u => u.correo.toLowerCase() === correoLimpio && u.clave === clave);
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
    const registrados = this.leerRegistrados();
    if (registrados.some(u => u.id === actualizado.id)) {
      localStorage.setItem(this.LLAVE_REGISTRADOS, JSON.stringify(
        registrados.map(u => u.id === actualizado.id ? { ...actualizado, rol: 'Ciudadano' } : u)
      ));
    } else {
      this.usuarios = this.usuarios.map(u => u.id === actualizado.id ? actualizado : u);
    }

    const nombres = this.leerNombres();
    nombres[actualizado.id] = actualizado.nombre;
    localStorage.setItem(this.LLAVE_NOMBRES, JSON.stringify(nombres));
    localStorage.setItem(this.LLAVE, JSON.stringify(actualizado));
    return actualizado;
  }

  private leerRegistrados(): Usuario[] {
    const texto = localStorage.getItem(this.LLAVE_REGISTRADOS);
    if (texto === null) {
      return [];
    }
    let datos: unknown;
    try {
      datos = JSON.parse(texto);
    } catch {
      throw new Error('No se pudieron leer las cuentas guardadas.');
    }
    if (!Array.isArray(datos) || !datos.every((item: unknown) => {
      if (!item || typeof item !== 'object') {
        return false;
      }
      const usuario = item as Partial<Usuario>;
      return typeof usuario.id === 'string' && typeof usuario.nombre === 'string' &&
        typeof usuario.correo === 'string' && typeof usuario.clave === 'string' &&
        usuario.rol === 'Ciudadano';
    })) {
      throw new Error('Las cuentas guardadas no tienen un formato válido.');
    }
    return datos as Usuario[];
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
