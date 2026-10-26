import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  registrando = false;
  nombre = '';
  correo = '';
  contrasena = '';
  confirmarContrasena = '';
  mensajeError = '';
  mensajeExito = '';

  constructor(private auth: AuthService, private router: Router) { }

  IniciarSecion(): void {
    this.mensajeError = '';
    this.mensajeExito = '';

    if (!this.correo || !this.contrasena) {
      this.mensajeError = 'Debes ingresar tu correo y contraseña.';
      return;
    }

    try {
      const usuario = this.auth.login(this.correo, this.contrasena);
      if (usuario === null) {
        this.mensajeError = 'Correo o contraseña incorrectos.';
        return;
      }
      this.router.navigate(['/inicio']);
    } catch (error) {
      this.mensajeError = error instanceof Error ? error.message : 'No se pudo iniciar sesión.';
    }
  }

  registrar(): void {
    this.mensajeError = '';
    this.mensajeExito = '';
    if (this.contrasena !== this.confirmarContrasena) {
      this.mensajeError = 'Las contraseñas no coinciden.';
      return;
    }

    try {
      const usuario = this.auth.registrarCiudadano(this.nombre, this.correo, this.contrasena);
      this.correo = usuario.correo;
      this.nombre = '';
      this.contrasena = '';
      this.confirmarContrasena = '';
      this.registrando = false;
      this.mensajeExito = 'Cuenta ciudadana creada. Ahora puedes iniciar sesión.';
    } catch (error) {
      this.mensajeError = error instanceof Error ? error.message : 'No se pudo crear la cuenta.';
    }
  }

  alternarRegistro(): void {
    this.registrando = !this.registrando;
    this.contrasena = '';
    this.confirmarContrasena = '';
    this.mensajeError = '';
    this.mensajeExito = '';
  }
}
