import { NivelPrecio } from '../nivelprecio.enum';
import { ETIQUETA_TIPO_ESPACIO, TipoEspacio } from '../tipoespacio.enum';
import { EspacioCatalogo } from '../../services/catalogo.service';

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
    horaCierre: '22:00'
  };
}

export function aEspacioCatalogo(f: FormularioEspacio): Omit<EspacioCatalogo, 'id'> {
  return {
    nombre: f.nombre.trim(),
    tipo: ETIQUETA_TIPO_ESPACIO[f.tipo],
    ubicacion: f.distrito,
    direccion: f.direccion ? `${f.direccion}, ${f.distrito}` : f.distrito,
    capacidad: f.capacidad,
    tarifa: f.tarifaHora,
    horario: `${f.horaApertura} - ${f.horaCierre}`,
    descripcion: f.descripcion,
    servicios: f.servicios,
    reglas: f.reglas.split('\n').map(r => r.trim()).filter(r => r)
  };
}