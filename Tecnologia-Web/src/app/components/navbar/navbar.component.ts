import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';

/** Sección del portal que se marca como activa en la barra. */
type NavSection = 'inicio' | 'espacios' | 'otra';

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css']
})
export class NavbarComponent {

  constructor(public auth: AuthService, private router: Router) { }

  /**
   * Inicio = portada sin pestaña elegida.
   * Espacios Públicos = sus pestañas (?seccion=...) y las páginas de espacios y reservas.
   */
  get section(): NavSection {
    const tree = this.router.parseUrl(this.router.url);
    const path = this.router.url.split(/[?#]/)[0];
    if (path === '/inicio') {
      return tree.queryParams['seccion'] ? 'espacios' : 'inicio';
    }
    if (path.startsWith('/espacio') || path.startsWith('/reservas')) {
      return 'espacios';
    }
    return 'otra';
  }

  signOut(): void {
    this.auth.logout();
    this.router.navigate(['/']);
  }
}
