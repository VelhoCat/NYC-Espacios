import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {

  correo: string = '';
  contrasena: string = '';
  mensajeError: string = '';

  constructor(private auth: AuthService, private router: Router) { }

  IniciarSecion(): void {

    this.mensajeError = '';

    if (!this.correo || !this.contrasena) {
      this.mensajeError = 'Debes ingresar tu correo y contraseña';
      return;
    }
    if (!this.correo.includes('@')) {
      this.mensajeError = 'Debes ingresar un correo válido';
      return;
    }

    const usuario = this.auth.login(this.correo, this.contrasena);

    if (usuario === null) {
      this.mensajeError = 'Correo o contraseña incorrectos';
      return;
    }

    this.router.navigate([usuario.rol === 'Administrador' ? '/admin' : '/catalogo']);
  }
}
