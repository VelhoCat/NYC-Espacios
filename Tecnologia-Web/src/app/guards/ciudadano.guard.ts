import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
<<<<<<< Updated upstream
=======

>>>>>>> Stashed changes
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class CiudadanoGuard implements CanActivate {
<<<<<<< Updated upstream
  constructor(private auth: AuthService, private router: Router) { }

  canActivate(): boolean {
    if (this.auth.estaLogueado() && !this.auth.esAdmin()) {
      return true;
    }
    this.router.navigate([this.auth.estaLogueado() ? '/admin' : '/']);
=======
  constructor(private auth: AuthService, private router: Router) {}

  canActivate(): boolean {
    if (!this.auth.esAdmin()) {
      return true;
    }
    this.router.navigate(['/admin']);
>>>>>>> Stashed changes
    return false;
  }
}
