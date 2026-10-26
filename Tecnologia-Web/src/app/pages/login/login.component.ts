import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  registering = false;
  name = '';
  email = '';
  password = '';
  confirmPassword = '';
  errorMessage = '';
  successMessage = '';

  constructor(private auth: AuthService, private router: Router) { }

  logIn(): void {
    this.errorMessage = '';
    this.successMessage = '';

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
      this.router.navigate(['/inicio']);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'No se pudo iniciar sesión.';
    }
  }

  register(): void {
    this.errorMessage = '';
    this.successMessage = '';
    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Las contraseñas no coinciden.';
      return;
    }

    try {
      const user = this.auth.registerCitizen(this.name, this.email, this.password);
      this.email = user.email;
      this.name = '';
      this.password = '';
      this.confirmPassword = '';
      this.registering = false;
      this.successMessage = 'Cuenta ciudadana creada. Ahora puedes iniciar sesión.';
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'No se pudo crear la cuenta.';
    }
  }

  toggleRegistration(): void {
    this.registering = !this.registering;
    this.password = '';
    this.confirmPassword = '';
    this.errorMessage = '';
    this.successMessage = '';
  }
}
