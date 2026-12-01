import { Injectable } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';

/** Páginas del apartado Espacios Públicos, en el orden en que aparecen en la sub-barra. */
export const SPACES_TABS: readonly string[] = ['/inicio', '/reservas', '/reportes'];

/**
 * Recuerda desde qué página se llegó para que la sub-barra de Espacios Públicos
 * pueda deslizar la línea y el contenido hacia el lado correcto.
 * La barra superior lo crea al iniciar la app, así escucha desde la primera navegación.
 */
@Injectable({ providedIn: 'root' })
export class SpacesTabsService {

  private originUrl = '';
  private slideRequested = false;

  constructor(private router: Router) {
    router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        // router.url todavía es la página que se está dejando
        this.originUrl = this.router.url;
      }
    });
  }

  /** Posición de la URL en la sub-barra, o -1 si no es una de sus páginas. */
  tabIndex(url: string): number {
    return SPACES_TABS.indexOf(url.split(/[?#]/)[0]);
  }

  /** Pestaña desde la que se llegó en la última navegación (-1 si se venía de otra parte). */
  originTab(): number {
    return this.tabIndex(this.originUrl);
  }

  /** La barra superior pide bajar suavemente hasta la sub-barra al llegar. */
  requestSlide(): boolean {
    this.slideRequested = true;
    return true;
  }

  /** Devuelve el pedido pendiente y lo consume. */
  takeSlideRequest(): boolean {
    const requested = this.slideRequested;
    this.slideRequested = false;
    return requested;
  }
}
