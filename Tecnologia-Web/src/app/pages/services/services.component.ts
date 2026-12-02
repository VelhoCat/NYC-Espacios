import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { PORTAL_SERVICES, PortalService } from '../../models/portal-services';
import { AuthService } from '../../services/auth.service';
import { SpacesTabsService } from '../../services/spaces-tabs.service';

/**
 * Portada del portal (/servicios). Después del login todos llegan aquí:
 * es la puerta de entrada a los apartados municipales. Por ahora solo
 * Espacios Públicos está disponible; el resto se muestra como «Próximamente».
 */
@Component({
  selector: 'app-services',
  templateUrl: './services.component.html',
  styleUrls: ['./services.component.css']
})
export class ServicesComponent {

  readonly services = PORTAL_SERVICES;

  constructor(
    private auth: AuthService,
    private router: Router,
    private tabs: SpacesTabsService
  ) { }

  get userName(): string {
    return this.auth.getCurrentUser()?.name ?? '';
  }

  get isAdmin(): boolean {
    return this.auth.isAdmin();
  }

  /** Un apartado se puede abrir si ya existe y si corresponde al rol del usuario. */
  isAvailable(service: PortalService): boolean {
    return !!service.route && !(service.citizenOnly && this.isAdmin);
  }

  unavailableLabel(service: PortalService): string {
    return service.route && service.citizenOnly ? 'Solo para ciudadanos' : 'Próximamente';
  }

  /** Abre el apartado; al llegar, la página baja suave hasta su sub-barra. */
  open(service: PortalService): boolean {
    if (!service.route || !this.isAvailable(service)) {
      return false;
    }
    this.tabs.requestSlide();
    this.router.navigate([service.route]);
    return true;
  }
}
