import { NivelPrecio } from './nivelprecio.enum';
import { TipoEspacio } from './tipoespacio.enum';


export interface Espacio {
  id: string;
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
