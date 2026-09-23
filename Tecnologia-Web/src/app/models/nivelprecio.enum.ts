export enum NivelPrecio {
  GRATUITO = 'free',
  BAJO = 'low',
  MEDIO = 'medium',
  ALTO = 'high'
}

export const ETIQUETA_NIVEL_PRECIO: Record<NivelPrecio, string> = {
  [NivelPrecio.GRATUITO]: 'Gratuito',
  [NivelPrecio.BAJO]: '$ Bajo',
  [NivelPrecio.MEDIO]: '$$ Medio',
  [NivelPrecio.ALTO]: '$$$ Alto'
};

export const NIVELES_PRECIO: { valor: NivelPrecio; etiqueta: string }[] =
  Object.values(NivelPrecio).map(v => ({
    valor: v,
    etiqueta: ETIQUETA_NIVEL_PRECIO[v]
  }));
