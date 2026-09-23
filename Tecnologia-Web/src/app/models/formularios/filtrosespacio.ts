import { NivelPrecio } from '../nivelprecio.enum';
import { TipoEspacio } from '../tipoespacio.enum';


export enum FiltroCubierto {
  TODOS = 'all',
  CUBIERTO = 'indoor',
  AIRE_LIBRE = 'outdoor'
}


export interface FiltrosEspacioDTO {
  tipos: TipoEspacio[];
  distritos: string[];
  capacidadMinima: number;
  cubierto: FiltroCubierto;
  nivelesPrecio: NivelPrecio[];
  servicios: string[];
}


export function filtrosVacios(): FiltrosEspacioDTO {
  return {
    tipos: [],
    distritos: [],
    capacidadMinima: 0,
    cubierto: FiltroCubierto.TODOS,
    nivelesPrecio: [],
    servicios: []
  };
}
