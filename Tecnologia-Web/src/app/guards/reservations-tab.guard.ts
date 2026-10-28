import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from '@angular/router';

/**
 * "Mis reservas" ya no es una página aparte: es una pestaña dentro de Espacios Públicos (Inicio).
 * Los enlaces antiguos a /reservas se redirigen a /inicio?seccion=reservas,
 * conservando los demás parámetros (por ejemplo ?creada=1).
 */
@Injectable({ providedIn: 'root' })
export class ReservationsTabGuard implements CanActivate {
  constructor(private router: Router) { }

  canActivate(route: ActivatedRouteSnapshot): UrlTree {
    return this.router.createUrlTree(['/inicio'], {
      queryParams: { ...route.queryParams, seccion: 'reservas' }
    });
  }
}
