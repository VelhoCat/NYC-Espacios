import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService, RegistrationChallenge } from '../../services/auth.service';

/** Pantallas del acceso: iniciar sesión, completar el registro y verificar el correo. */
type AccessView = 'login' | 'register' | 'verify';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  view: AccessView = 'login';
  name = '';
  email = '';
  password = '';
  confirmPassword = '';
  code = '';
  /** Aviso del correo mientras se escribe (por ejemplo gmial.com en vez de gmail.com). */
  emailWarning = '';
  errorMessage = '';
  successMessage = '';
  /**
   * Correo "enviado" con el código. No hay servidor de correo: el mensaje
   * se muestra en una bandeja simulada dentro de la misma pantalla.
   */
  challenge: RegistrationChallenge | null = null;

  constructor(private auth: AuthService, private router: Router) { }

  get title(): string {
    if (this.view === 'register') {
      return 'Crear cuenta ciudadana';
    }
    return this.view === 'verify' ? 'Verifica tu correo' : 'Iniciar sesión';
  }

  get subtitle(): string {
    if (this.view === 'register') {
      return 'Regístrate para reservar espacios públicos';
    }
    return this.view === 'verify'
      ? 'Ingresa el código de 6 dígitos para crear tu cuenta'
      : 'Accede con tu cuenta municipal';
  }

  /** Hora en que vence el código (HH:mm). */
  get codeExpiresAt(): string {
    if (!this.challenge) {
      return '';
    }
    return new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' })
      .format(new Date(this.challenge.expiresAt));
  }

  logIn(): void {
    this.clearMessages();
    if (!this.email || !this.password) {
      this.errorMessage = 'Debes ingresar tu correo y contraseña.';
      return;
    }

    try {
      const user = this.auth.login(this.email, this.password);
      if (user === null) {
        this.errorMessage = 'Correo o contraseña incorrectos.';
        return;
      }
      // Servicios es la portada del portal para todos los usuarios
      this.router.navigate(['/servicios']);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'No se pudo iniciar sesión.';
    }
  }

  /** Revisa el correo al salir del campo y avisa errores de tipeo frecuentes. */
  checkEmail(): string {
    this.emailWarning = this.email.trim() ? (this.auth.emailProblem(this.email) ?? '') : '';
    return this.emailWarning;
  }

  /** Paso 1: valida los datos y "envía" el código. La cuenta todavía no existe. */
  startRegistration(): void {
    this.clearMessages();
    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Las contraseñas no coinciden.';
      return;
    }

    try {
      this.challenge = this.auth.startRegistration(this.name, this.email, this.password);
      this.code = '';
      this.emailWarning = '';
      this.view = 'verify';
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'No se pudo iniciar el registro.';
    }
  }

  /** Paso 2: con el código correcto se crea la cuenta y se vuelve a iniciar sesión. */
  confirmCode(): void {
    this.clearMessages();
    if (!this.challenge) {
      this.view = 'register';
      return;
    }
    if (!/^\d{6}$/.test(this.code.trim())) {
      this.errorMessage = 'El código tiene 6 dígitos.';
      return;
    }

    try {
      const user = this.auth.confirmRegistration(this.challenge.email, this.code);
      this.resetRegistration();
      this.email = user.email;
      this.view = 'login';
      this.successMessage = 'Correo verificado y cuenta creada. Ya puedes iniciar sesión.';
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'No se pudo verificar el código.';
    }
  }

  resendCode(): void {
    this.clearMessages();
    if (!this.challenge) {
      return;
    }
    try {
      this.challenge = this.auth.resendCode(this.challenge.email);
      this.code = '';
      this.successMessage = 'Te enviamos un código nuevo.';
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'No se pudo reenviar el código.';
    }
  }

  /** Volver al formulario para corregir los datos (se pide un código nuevo al reenviar). */
  backToForm(): void {
    this.clearMessages();
    this.code = '';
    this.challenge = null;
    this.view = 'register';
  }

  toggleRegistration(): void {
    this.view = this.view === 'login' ? 'register' : 'login';
    this.resetRegistration();
    this.clearMessages();
  }

  private resetRegistration(): void {
    this.name = '';
    this.password = '';
    this.confirmPassword = '';
    this.code = '';
    this.challenge = null;
    this.emailWarning = '';
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }
}
