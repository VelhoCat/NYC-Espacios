import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class CiudadanoGuard implements CanActivate {
  constructor(private auth: AuthService, private router: Router) { }

  canActivate(): boolean {
    if (this.auth.estaLogueado() && !this.auth.esAdmin()) {
      return true;
    }
    this.router.navigate([this.auth.estaLogueado() ? '/admin' : '/']);
    return false;
  }
}
