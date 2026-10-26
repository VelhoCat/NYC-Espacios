import { PriceLevel } from './price-level.enum';
import { SpaceType } from './space-type.enum';


export interface Space {
  id: number;
  name: string;
  type: SpaceType;
  district: string;
  capacity: number;
  address?: string;
  isCovered: boolean;
  hourlyRate: number;
  priceLevel: PriceLevel;
  services: string[];
  description?: string;
  photoUrl?: string;
  rules?: string;
  openingTime: string;
  closingTime: string;
  createdAt: string;
  /**
   * HU-14: días de la semana en que el espacio puede reservarse
   * (1 = lunes … 5 = viernes). Si falta, se asume lunes a viernes.
   */
  availableDays?: number[];
  /** Si es falso, solo se muestra en administración y no acepta reservas. */
  enabled?: boolean;
}

export const DISTRICTS: string[] = [
  'Manhattan',
  'Brooklyn',
  'Queens',
  'Bronx',
  'Staten Island'
];


export const SERVICES: string[] = [
  'WiFi',
  'Estacionamiento',
  'Cocina',
  'Accesibilidad',
  'Baños',
  'Sonido'
];

/** Días hábiles seleccionables al configurar un espacio (HU-14). */
export const WEEK_DAYS: { value: number; label: string; short: string }[] = [
  { value: 1, label: 'Lunes', short: 'Lun' },
  { value: 2, label: 'Martes', short: 'Mar' },
  { value: 3, label: 'Miércoles', short: 'Mié' },
  { value: 4, label: 'Jueves', short: 'Jue' },
  { value: 5, label: 'Viernes', short: 'Vie' }
];
