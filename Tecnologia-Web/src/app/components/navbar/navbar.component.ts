import { Component, ElementRef, HostListener, OnDestroy, ViewChild } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';

import { AppNotification } from '../../models/app-notification';
import { UPCOMING_SERVICES } from '../../models/portal-services';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { SpacesTabsService } from '../../services/spaces-tabs.service';

/** Apartado del portal que se marca como activo en la barra. */
type NavSection = 'servicios' | 'espacios' | 'admin' | 'otra';

/** Páginas que pertenecen al apartado Espacios Públicos. */
const SPACES_PATHS = ['/inicio', '/reservas', '/reportes', '/espacio'];

/**
 * Barra fija del portal: Servicios (portada) · Espacios Públicos · apartados «Próximamente»,
 * campana de avisos y avatar con el menú del usuario.
 */
@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css']
})
export class NavbarComponent implements OnDestroy {

  /** Apartados que aún no existen: se ven en la barra, pero deshabilitados. */
  readonly upcoming = UPCOMING_SERVICES;

  /** Panel de la campana abierto o cerrado. */
  bellOpen = false;

  @ViewChild('menu') private menu?: ElementRef<HTMLDetailsElement>;

  /** Todos los avisos guardados; la barra muestra solo los del usuario conectado. */
  private notifications: AppNotification[] = [];
  private readonly subs = new Subscription();

  constructor(
    public auth: AuthService,
    private router: Router,
    private notificationService: NotificationService,
    // Se inyecta aquí para que el servicio exista desde la primera navegación
    private tabs: SpacesTabsService,
    private host: ElementRef<HTMLElement>
  ) {
    this.subs.add(this.notificationService.all().subscribe(list => this.notifications = list));
    // Al cambiar de página se cierran la campana y el menú del usuario
    this.subs.add(this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => this.closePanels()));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get section(): NavSection {
    const path = this.router.url.split(/[?#]/)[0];
    if (path === '/servicios') {
      return 'servicios';
    }
    if (path.startsWith('/admin')) {
      return 'admin';
    }
    if (SPACES_PATHS.some(page => path === page || path.startsWith(page + '/'))) {
      return 'espacios';
    }
    return 'otra';
  }

  /** Avisos del usuario conectado, del más nuevo al más antiguo. */
  get myNotifications(): AppNotification[] {
    const user = this.auth.getCurrentUser();
    return user === null
      ? []
      : this.notificationService.filterFor(this.notifications, user.id, this.auth.isAdmin());
  }

  get unreadCount(): number {
    return this.myNotifications.filter(notification => !notification.read).length;
  }

  toggleBell(): boolean {
    this.bellOpen = !this.bellOpen;
    if (this.menu) {
      this.menu.nativeElement.open = false;
    }
    return this.bellOpen;
  }

  /** Al abrir un aviso queda leído y, si tiene enlace, lleva a esa página. */
  openNotification(notification: AppNotification): void {
    this.notificationService.markRead(notification.id);
    this.bellOpen = false;
    if (notification.link) {
      this.router.navigate([notification.link], { queryParams: notification.queryParams });
    }
  }

  /** Marca como leídos todos los avisos del usuario; devuelve cuántos cambiaron. */
  markAllRead(): number {
    const user = this.auth.getCurrentUser();
    return user === null ? 0 : this.notificationService.markAllRead(user.id, this.auth.isAdmin());
  }

  /** Fecha del aviso en palabras: «hace 5 min», «hace 2 h», «hace 3 días». */
  timeAgo(isoDate: string): string {
    const minutes = Math.floor((Date.now() - new Date(isoDate).getTime()) / 60_000);
    if (Number.isNaN(minutes) || minutes < 1) {
      return 'recién';
    }
    if (minutes < 60) {
      return `hace ${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      return `hace ${hours} h`;
    }
    const days = Math.floor(hours / 24);
    return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
  }

  /**
   * Espacios Públicos: abre el apartado y baja suave hasta su sub-barra.
   * Si ya estamos ahí, solo se hace el desplazamiento.
   */
  goToSpaces(event: Event): void {
    event.preventDefault();
    const path = this.router.url.split(/[?#]/)[0];
    if (path === '/inicio') {
      document.querySelector('app-spaces-subnav')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    this.tabs.requestSlide();
    this.router.navigate(['/inicio']);
  }

  signOut(): void {
    this.closePanels();
    this.auth.logout();
    this.router.navigate(['/']);
  }

  /** Un clic fuera de la campana o del menú los cierra. */
  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    const bell = this.host.nativeElement.querySelector('.avisos');
    if (this.bellOpen && target && bell && !bell.contains(target)) {
      this.bellOpen = false;
    }
    const menu = this.menu?.nativeElement;
    if (menu?.open && target && !menu.contains(target)) {
      menu.open = false;
    }
  }

  @HostListener('document:keydown.escape')
  closePanels(): void {
    this.bellOpen = false;
    if (this.menu) {
      this.menu.nativeElement.open = false;
    }
  }
}
