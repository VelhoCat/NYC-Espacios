import { NivelPrecio } from '../nivelprecio.enum';
import { TipoEspacio } from '../tipoespacio.enum';

export interface FormularioEspacio {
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
  /** HU-14: días en que el espacio acepta reservas (1 = lunes … 5 = viernes). */
  diasDisponibles: number[];
}

export function espacioVacio(): FormularioEspacio {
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
    horaCierre: '22:00',
    diasDisponibles: [1, 2, 3, 4, 5]
  };
}
