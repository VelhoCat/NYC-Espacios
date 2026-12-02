import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Protege la ruta pública (login): si ya hay sesión, no tiene sentido volver a entrar,
 * así que lleva a Servicios, la portada del portal.
 */
@Injectable({ providedIn: 'root' })
export class PublicGuard implements CanActivate {

  constructor(private auth: AuthService, private router: Router) { }

  canActivate(): boolean {
    if (!this.auth.isLoggedIn()) {
      return true;
    }
    this.router.navigate(['/servicios']);
    return false;
  }
}
