import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Protege las rutas públicas (login): si ya hay sesión, redirige al inicio. */
@Injectable({ providedIn: 'root' })
export class PublicGuard implements CanActivate {

  constructor(private auth: AuthService, private router: Router) { }

  canActivate(): boolean {
    if (!this.auth.isLoggedIn()) {
      return true;
    }
    this.router.navigate(['/inicio']);
    return false;
  }
}
