export enum NivelPrecio {
  GRATUITO = 'free',
  BAJO = 'low',
  MEDIO = 'medium',
  ALTO = 'high'
}

/** Clasificación automática por tarifa: 0 gratuito, hasta 20 bajo, hasta 35 medio, más alto alto. */
export function nivelPrecioDesdeTarifa(tarifa: number): NivelPrecio {
  const valor = Number(tarifa);
  if (!Number.isFinite(valor) || valor <= 0) { return NivelPrecio.GRATUITO; }
  if (valor <= 20) { return NivelPrecio.BAJO; }
  if (valor <= 35) { return NivelPrecio.MEDIO; }
  return NivelPrecio.ALTO;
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
