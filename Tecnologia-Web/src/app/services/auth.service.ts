import { Injectable } from '@angular/core';
import { User } from '../models/user';
import { StorageService } from './storage.service';

/** Código de verificación "enviado" al correo (simulado: no hay servidor de correo). */
export interface RegistrationChallenge {
  email: string;
  code: string;
  expiresAt: string;
}

interface PendingRegistration extends RegistrationChallenge {
  name: string;
  password: string;
  attempts: number;
}

const PENDING_KEY = 'pendingRegistrations';
const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;

/** Errores de tipeo frecuentes en dominios de correo. */
const DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cl': 'gmail.com',
  'gnail.com': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.co': 'hotmail.com',
  'outlok.com': 'outlook.com', 'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com'
};

/** Correos temporales/desechables: no sirven para identificar a un ciudadano. */
const DISPOSABLE_DOMAINS = [
  'mailinator.com', 'yopmail.com', 'tempmail.com', 'temp-mail.org', '10minutemail.com',
  'guerrillamail.com', 'trashmail.com', 'sharklasers.com'
];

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

  /**
   * Revisa formato, dominio y errores de tipeo del correo.
   * Devuelve el problema encontrado o null si el correo es aceptable.
   */
  emailProblem(email: string): string | null {
    const clean = email.trim().toLowerCase();
    // usuario@dominio.tld: sin espacios, un solo @, dominio con al menos un punto y TLD de 2+ letras
    if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(clean) || clean.includes('..')) {
      return 'Ingresa un correo válido, por ejemplo nombre@gmail.com.';
    }
    const domain = clean.split('@')[1];
    if (DOMAIN_TYPOS[domain]) {
      return `¿Quisiste escribir @${DOMAIN_TYPOS[domain]}? Revisa el dominio de tu correo.`;
    }
    if (DISPOSABLE_DOMAINS.includes(domain)) {
      return 'No se aceptan correos temporales. Usa un correo personal que revises.';
    }
    return null;
  }

  /** Contraseña: 8+ caracteres con al menos una letra y un número. */
  passwordProblem(password: string): string | null {
    if (password.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres.';
    }
    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      return 'La contraseña debe combinar letras y números.';
    }
    return null;
  }

  /**
   * Paso 1 del registro: valida los datos y "envía" un código de 6 dígitos al correo.
   * La cuenta todavía NO existe: se crea recién al confirmar el código (paso 2),
   * lo que demuestra que la persona tiene acceso a ese correo.
   * En este prototipo el envío es simulado: el código se devuelve para mostrarlo en pantalla.
   */
  startRegistration(name: string, email: string, password: string): RegistrationChallenge {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 3) {
      throw new Error('Ingresa tu nombre completo.');
    }
    const problem = this.emailProblem(cleanEmail) ?? this.passwordProblem(password);
    if (problem) {
      throw new Error(problem);
    }
    if (this.emailTaken(cleanEmail)) {
      throw new Error('Ya existe una cuenta con ese correo.');
    }
    const pending: PendingRegistration = {
      name: cleanName,
      email: cleanEmail,
      password,
      code: this.newCode(),
      expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString(),
      attempts: 0
    };
    this.savePending({ ...this.readPending(), [cleanEmail]: pending });
    return { email: pending.email, code: pending.code, expiresAt: pending.expiresAt };
  }

  /** Genera y "envía" un código nuevo para un registro en curso. */
  resendCode(email: string): RegistrationChallenge {
    const cleanEmail = email.trim().toLowerCase();
    const all = this.readPending();
    const pending = all[cleanEmail];
    if (!pending) {
      throw new Error('No hay un registro en curso para ese correo. Vuelve a completar el formulario.');
    }
    const renewed: PendingRegistration = {
      ...pending,
      code: this.newCode(),
      attempts: 0,
      expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString()
    };
    this.savePending({ ...all, [cleanEmail]: renewed });
    return { email: renewed.email, code: renewed.code, expiresAt: renewed.expiresAt };
  }

  /** Paso 2 del registro: si el código es correcto y vigente, crea la cuenta y la devuelve. */
  confirmRegistration(email: string, code: string): User {
    const cleanEmail = email.trim().toLowerCase();
    const all = this.readPending();
    const pending = all[cleanEmail];
    if (!pending) {
      throw new Error('No hay un registro en curso para ese correo.');
    }
    if (new Date(pending.expiresAt).getTime() < Date.now()) {
      throw new Error('El código venció. Pide uno nuevo.');
    }
    if (pending.attempts >= MAX_ATTEMPTS) {
      throw new Error('Demasiados intentos. Pide un código nuevo.');
    }
    if (code.trim() !== pending.code) {
      this.savePending({ ...all, [cleanEmail]: { ...pending, attempts: pending.attempts + 1 } });
      const left = MAX_ATTEMPTS - pending.attempts - 1;
      throw new Error(`Código incorrecto. Te quedan ${left} intento${left === 1 ? '' : 's'}.`);
    }
    const user = this.registerCitizen(pending.name, pending.email, pending.password);
    const rest = { ...all };
    delete rest[cleanEmail];
    this.savePending(rest);
    return user;
  }

  /** Crea la cuenta ciudadana. Se usa al confirmar el correo (ver confirmRegistration). */
  registerCitizen(name: string, email: string, password: string): User {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) {
      throw new Error('Ingresa un nombre y un correo válido.');
    }
    const problem = this.emailProblem(cleanEmail) ?? this.passwordProblem(password);
    if (problem) {
      throw new Error(problem);
    }

    const registered = this.readRegistered();
    if (this.emailTaken(cleanEmail)) {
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

  /** Cierra la sesión. Devuelve false si no había nadie conectado. */
  logout(): boolean {
    const wasLoggedIn = this.isLoggedIn();
    localStorage.removeItem(this.CURRENT_USER_KEY);
    return wasLoggedIn;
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

  private emailTaken(email: string): boolean {
    return [...this.users, ...this.readRegistered()].some(u => u.email.toLowerCase() === email);
  }

  private newCode(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  private readPending(): Record<string, PendingRegistration> {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}');
      return data && typeof data === 'object' && !Array.isArray(data)
        ? data as Record<string, PendingRegistration>
        : {};
    } catch {
      return {};
    }
  }

  private savePending(pending: Record<string, PendingRegistration>): Record<string, PendingRegistration> {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    return pending;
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
