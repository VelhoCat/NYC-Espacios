import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {

  correo: string = '';
  contrasena: string = '';
  mensajeError: string = '';

  constructor(private router: Router) { }

  IniciarSecion(): void {

    this.mensajeError = '';

    if (!this.correo  || !this.contrasena) {
      this.mensajeError = 'Debes ingresar tu correo y contraseña';
      return;
    } 
    if (!this.correo.includes('@')) {
      this.mensajeError = 'Debes ingresar un correo válido';
      return;
    }
    //solución temporal
    if (this.correo==='admin' && this.contrasena==='1234') { 
      this.router.navigate(['admin']);
    }
    else {
      this.mensajeError = 'Correo o contraseña incorrectos';
    }
  }
}
