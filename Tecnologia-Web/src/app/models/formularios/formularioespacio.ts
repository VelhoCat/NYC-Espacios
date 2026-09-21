import { NivelPrecio } from '../nivel-precio.enum';
import { TipoEspacio } from '../tipo-espacio.enum';

export interface CrearEspacioDTO {
  nombre: string;
  tipo: TipoEspacio;
  distrito: string;
  direccion: string;
  capacidad: number;
  esCubierto: boolean;
  tarifaHora: number;
  nivelPrecio: NivelPrecio;
  servicios: string[];
  descripcion: string;
  urlFoto: string;
  reglas: string;
  horaApertura: string;
  horaCierre: string;
}

export function espacioVacio(): CrearEspacioDTO {
  return {
    nombre: '',
    tipo: TipoEspacio.SALON_COMUNITARIO,
    distrito: 'Manhattan',
    direccion: '',
    capacidad: 50,
    esCubierto: true,
    tarifaHora: 0,
    nivelPrecio: NivelPrecio.GRATUITO,
    servicios: [],
    descripcion: '',
    urlFoto: '',
    reglas: '',
    horaApertura: '08:00',
    horaCierre: '22:00'
  };
}