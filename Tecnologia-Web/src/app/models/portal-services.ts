/**
 * Apartados del Portal Municipal. La misma lista alimenta la portada (Servicios)
 * y la barra superior, así un apartado nuevo se agrega en un solo lugar.
 */
export interface PortalService {
  id: string;
  title: string;
  description: string;
  /** Ícono simple de la tarjeta. */
  icon: string;
  /** Ruta del apartado. Sin ruta, el apartado aún no existe y se muestra como «Próximamente». */
  route?: string;
  /** Solo para ciudadanos: la administración trabaja desde su propio panel. */
  citizenOnly?: boolean;
}

export const PORTAL_SERVICES: PortalService[] = [
  {
    id: 'espacios',
    title: 'Espacios Públicos',
    description: 'Reserva canchas, salones comunitarios, plazas y centros culturales de la ciudad.',
    icon: '🏟️',
    route: '/inicio',
    citizenOnly: true
  },
  {
    id: 'permisos',
    title: 'Permisos y patentes',
    description: 'Solicita permisos para eventos, obras menores y patentes comerciales.',
    icon: '📄'
  },
  {
    id: 'pagos',
    title: 'Pagos municipales',
    description: 'Paga contribuciones, multas y derechos municipales en línea.',
    icon: '💳'
  },
  {
    id: 'reclamos',
    title: 'Reclamos',
    description: 'Reporta problemas de alumbrado, basura o veredas en tu barrio.',
    icon: '📣'
  },
  {
    id: 'biblioteca',
    title: 'Biblioteca y cultura',
    description: 'Revisa la agenda cultural y reserva libros de las bibliotecas públicas.',
    icon: '📚'
  }
];

/** Apartados que todavía no están disponibles (se muestran deshabilitados). */
export const UPCOMING_SERVICES: PortalService[] = PORTAL_SERVICES.filter(service => !service.route);
