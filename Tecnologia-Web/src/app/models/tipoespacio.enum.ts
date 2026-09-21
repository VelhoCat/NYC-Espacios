export enum TipoEspacio {
  CANCHA_DEPORTIVA = 'cancha_deportiva',
  SALON_COMUNITARIO = 'salon_comunitario',
  PLAZA = 'plaza',
  CENTRO_CULTURAL = 'centro_cultural',
  QUINCHO = 'quincho',
  SALA_REUNIONES = 'sala_reuniones'
}


export const ETIQUETA_TIPO_ESPACIO: Record<TipoEspacio, string> = {
  [TipoEspacio.CANCHA_DEPORTIVA]: 'Cancha Deportiva',
  [TipoEspacio.SALON_COMUNITARIO]: 'Salón Comunitario',
  [TipoEspacio.PLAZA]: 'Plaza',
  [TipoEspacio.CENTRO_CULTURAL]: 'Centro Cultural',
  [TipoEspacio.QUINCHO]: 'Quincho',
  [TipoEspacio.SALA_REUNIONES]: 'Sala de Reuniones'
};

export const TIPOS_ESPACIO: { valor: TipoEspacio; etiqueta: string }[] =
  Object.values(TipoEspacio).map(v => ({
    valor: v,
    etiqueta: ETIQUETA_TIPO_ESPACIO[v]
  }));
