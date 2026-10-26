export type Role = 'Ciudadano' | 'Administrador';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
}
