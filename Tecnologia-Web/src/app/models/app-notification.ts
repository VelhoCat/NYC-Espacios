/** Aviso que el portal le muestra a un usuario (campana del navbar). */
export interface AppNotification {
  id: string;
  /** Destinatario: id del usuario, o 'admin' para todo el equipo municipal. */
  recipient: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  /** Ruta a la que lleva el aviso al hacer clic (opcional). */
  link?: string;
  /** Parámetros de la ruta (por ejemplo { espacio: '3' }). */
  queryParams?: Record<string, string>;
}

/** Destinatario especial: cualquier usuario administrador. */
export const ADMIN_RECIPIENT = 'admin';
