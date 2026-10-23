import { NivelPrecio } from './nivelprecio.enum';
import { TipoEspacio } from './tipoespacio.enum';


export interface Espacio {
  id: number;
  nombre: string;
  tipo: TipoEspacio;
  distrito: string;
  capacidad: number;
  direccion?: string;
  esCubierto: boolean;
  tarifaHora: number;
  nivelPrecio: NivelPrecio;
  servicios: string[];
  descripcion?: string;
  urlFoto?: string;
  reglas?: string;
  horaApertura: string;
  horaCierre: string;
  fechaCreacion: string;
  /**
   * HU-14: días de la semana en que el espacio puede reservarse
   * (1 = lunes … 5 = viernes). Si falta, se asume lunes a viernes.
   */
  diasDisponibles?: number[];
  /** Si es falso, solo se muestra en administración y no acepta reservas. */
  habilitado?: boolean;
}

export const DISTRITOS: string[] = [
  'Manhattan',
  'Brooklyn',
  'Queens',
  'Bronx',
  'Staten Island'
];


export const SERVICIOS: string[] = [
  'WiFi',
  'Estacionamiento',
  'Cocina',
  'Accesibilidad',
  'Baños',
  'Sonido'
];

/** Días hábiles seleccionables al configurar un espacio (HU-14). */
export const DIAS_SEMANA: { valor: number; etiqueta: string; corto: string }[] = [
  { valor: 1, etiqueta: 'Lunes', corto: 'Lun' },
  { valor: 2, etiqueta: 'Martes', corto: 'Mar' },
  { valor: 3, etiqueta: 'Miércoles', corto: 'Mié' },
  { valor: 4, etiqueta: 'Jueves', corto: 'Jue' },
  { valor: 5, etiqueta: 'Viernes', corto: 'Vie' }
];
