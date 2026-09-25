import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Protege las rutas públicas (login): si ya hay sesión, redirige según el rol. */
@Injectable({ providedIn: 'root' })
export class PublicoGuard implements CanActivate {

  constructor(private auth: AuthService, private router: Router) { }

  canActivate(): boolean {
    if (!this.auth.estaLogueado()) {
      return true;
    }
    this.router.navigate([this.auth.esAdmin() ? '/admin' : '/catalogo']);
    return false;
  }
}
