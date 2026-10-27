import { Injectable } from '@angular/core';
import { User } from '../models/user';
import { StorageService } from './storage.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly CURRENT_USER_KEY = 'currentUser';
  private readonly NAMES_KEY = 'userNames';
  private readonly REGISTERED_KEY = 'registeredCitizens';

  /** Usuarios simulados: en esta etapa del curso no hay backend. */
  private users: User[] = [
    { id: 'u1', name: 'Juan Vecino', email: 'ciudadano@nyc.gov', password: '1234', role: 'Ciudadano' },
    { id: 'a1', name: 'Ana Municipal', email: 'admin@nyc.gov', password: 'admin1234', role: 'Administrador' }
  ];

  constructor(private storage: StorageService) {}

  registerCitizen(name: string, email: string, password: string): User {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Ingresa un nombre y un correo válido.');
    }
    if (password.length < 8) {
      throw new Error('La contraseña debe tener al menos 8 caracteres.');
    }

    const registered = this.readRegistered();
    if ([...this.users, ...registered].some(u => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('Ya existe una cuenta con ese correo.');
    }

    const user: User = {
      id: this.storage.newId('u'),
      name: cleanName,
      email: cleanEmail,
      password,
      role: 'Ciudadano'
    };
    localStorage.setItem(this.REGISTERED_KEY, JSON.stringify([...registered, user]));
    return user;
  }

  login(email: string, password: string): User | null {
    const cleanEmail = email.trim().toLowerCase();
    const found = [...this.users, ...this.readRegistered()]
      .find(u => u.email.toLowerCase() === cleanEmail && u.password === password);
    if (!found) {
      return null;
    }
    const savedName = this.readNames()[found.id];
    const user = savedName
      ? { ...found, name: savedName }
      : found;
    localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(user));
    return user;
  }

  logout(): void {
    localStorage.removeItem(this.CURRENT_USER_KEY);
  }

  getCurrentUser(): User | null {
    const text = localStorage.getItem(this.CURRENT_USER_KEY);
    return text === null ? null : JSON.parse(text);
  }

  isLoggedIn(): boolean {
    return this.getCurrentUser() !== null;
  }

  isAdmin(): boolean {
    return this.getCurrentUser()?.role === 'Administrador';
  }

  updateProfile(name: string, newPassword?: string): User | null {
    const current = this.getCurrentUser();
    if (current === null || !name.trim()) {
      return null;
    }

    const updated: User = {
      ...current,
      name: name.trim(),
      password: newPassword?.trim() ? newPassword.trim() : current.password
    };
    const registered = this.readRegistered();
    if (registered.some(u => u.id === updated.id)) {
      localStorage.setItem(this.REGISTERED_KEY, JSON.stringify(
        registered.map(u => u.id === updated.id ? { ...updated, role: 'Ciudadano' } : u)
      ));
    } else {
      this.users = this.users.map(u => u.id === updated.id ? updated : u);
    }

    const names = this.readNames();
    names[updated.id] = updated.name;
    localStorage.setItem(this.NAMES_KEY, JSON.stringify(names));
    localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(updated));
    return updated;
  }

  private readRegistered(): User[] {
    const text = localStorage.getItem(this.REGISTERED_KEY);
    if (text === null) {
      return [];
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('No se pudieron leer las cuentas guardadas.');
    }
    if (!Array.isArray(data) || !data.every((item: unknown) => {
      if (!item || typeof item !== 'object') {
        return false;
      }
      const user = item as Partial<User>;
      return typeof user.id === 'string' && typeof user.name === 'string' &&
        typeof user.email === 'string' && typeof user.password === 'string' &&
        user.role === 'Ciudadano';
    })) {
      throw new Error('Las cuentas guardadas no tienen un formato válido.');
    }
    return data as User[];
  }

  private readNames(): Record<string, string> {
    const text = localStorage.getItem(this.NAMES_KEY);
    if (text === null) {
      return {};
    }

    const names: unknown = JSON.parse(text);
    if (names === null || typeof names !== 'object' || Array.isArray(names)) {
      throw new Error('No se pudieron leer los nombres de perfil guardados.');
    }
    if (!Object.entries(names).every(([id, name]) => id.length > 0 && typeof name === 'string')) {
      throw new Error('Los nombres de perfil guardados no tienen un formato válido.');
    }

    return names as Record<string, string>;
  }
}
