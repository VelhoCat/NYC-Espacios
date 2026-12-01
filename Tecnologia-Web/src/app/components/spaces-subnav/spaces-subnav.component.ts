import { AfterViewInit, Component, ElementRef, HostBinding, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule, Scroll } from '@angular/router';
import { Subscription, filter, take } from 'rxjs';

import { SPACES_TABS, SpacesTabsService } from '../../services/spaces-tabs.service';

interface SubnavTab {
  link: string;
  label: string;
}

/**
 * Sub-barra del apartado Espacios Públicos: Espacios · Mis reservas · Mis reportes.
 * Se repite arriba de esas tres páginas. Al cambiar de pestaña la línea celeste se desliza
 * desde la pestaña anterior y el contenido entra desde ese lado, como si fuera una sola página.
 */
@Component({
  selector: 'app-spaces-subnav',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <nav class="subnav-ciudadano" aria-label="Secciones de Espacios Públicos">
      <div class="subnav-ciudadano__pestanas">
        <a *ngFor="let tab of tabs; let i = index" [routerLink]="tab.link"
           [class.subnav-ciudadano__activo]="i === current"
           [attr.aria-current]="i === current ? 'page' : null">{{ tab.label }}</a>
        <span class="subnav-ciudadano__indicador" aria-hidden="true"
              [class.subnav-ciudadano__indicador--animado]="animated"
              [style.transform]="'translateX(' + indicator * 100 + '%)'"></span>
      </div>
    </nav>
  `,
  styles: [`:host { display: block; }`]
})
export class SpacesSubnavComponent implements OnInit, AfterViewInit, OnDestroy {

  readonly tabs: SubnavTab[] = [
    { link: SPACES_TABS[0], label: 'Espacios' },
    { link: SPACES_TABS[1], label: 'Mis reservas' },
    { link: SPACES_TABS[2], label: 'Mis reportes' }
  ];

  /** Pestaña de esta página. */
  current = 0;
  /** Dónde está dibujada la línea; parte en la pestaña anterior y luego se desliza. */
  indicator = 0;
  /** La transición se activa después del primer cuadro, para que se vea el movimiento. */
  animated = false;

  /** Clases que usa styles.css para que el contenido entre desde la derecha o la izquierda. */
  @HostBinding('class.subnav--desde-derecha') fromRight = false;
  @HostBinding('class.subnav--desde-izquierda') fromLeft = false;

  private sub?: Subscription;
  private frame = 0;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private tabsService: SpacesTabsService,
    private host: ElementRef<HTMLElement>
  ) { }

  ngOnInit(): void {
    this.current = Math.max(this.tabsService.tabIndex('/' + (this.route.snapshot.routeConfig?.path ?? '')), 0);
    const origin = this.tabsService.originTab();
    const switchedTab = origin >= 0 && origin !== this.current;
    const slideRequested = this.tabsService.takeSlideRequest();

    this.indicator = switchedTab ? origin : this.current;
    this.fromRight = switchedTab && origin < this.current;
    this.fromLeft = switchedTab && origin > this.current;

    if (switchedTab || slideRequested) {
      // El router sube la página al cambiar de ruta; después de eso se ubica la sub-barra
      this.sub = this.router.events.pipe(
        filter((event): event is Scroll => event instanceof Scroll),
        take(1)
      ).subscribe(event => {
        if (!event.position && !event.anchor) {
          this.bringIntoView(switchedTab ? 'auto' : 'smooth');
        }
      });
    }
  }

  ngAfterViewInit(): void {
    this.frame = requestAnimationFrame(() => {
      this.frame = requestAnimationFrame(() => {
        this.animated = true;
        this.indicator = this.current;
      });
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.sub?.unsubscribe();
  }

  /**
   * Cambio de pestaña: deja la sub-barra justo bajo la barra superior, en el mismo lugar que antes.
   * Desde la barra superior: baja suavemente hasta el apartado.
   */
  private bringIntoView(behavior: ScrollBehavior): boolean {
    const element = this.host.nativeElement;
    if (typeof element.scrollIntoView !== 'function') {
      return false;
    }
    element.scrollIntoView({ behavior, block: 'start' });
    return true;
  }
}
