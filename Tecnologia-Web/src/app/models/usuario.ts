export type Rol = 'Ciudadano' | 'Administrador';

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  clave: string;
  rol: Rol;
}
