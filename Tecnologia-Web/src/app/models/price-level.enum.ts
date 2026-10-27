export enum PriceLevel {
  FREE = 'free',
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high'
}

/** Clasificación automática por tarifa: 0 gratuito, hasta 20 bajo, hasta 35 medio, más alto alto. */
export function priceLevelFromRate(rate: number): PriceLevel {
  const value = Number(rate);
  if (!Number.isFinite(value) || value <= 0) { return PriceLevel.FREE; }
  if (value <= 20) { return PriceLevel.LOW; }
  if (value <= 35) { return PriceLevel.MEDIUM; }
  return PriceLevel.HIGH;
}

export const PRICE_LEVEL_LABEL: Record<PriceLevel, string> = {
  [PriceLevel.FREE]: 'Gratuito',
  [PriceLevel.LOW]: '$ Bajo',
  [PriceLevel.MEDIUM]: '$$ Medio',
  [PriceLevel.HIGH]: '$$$ Alto'
};

export const PRICE_LEVELS: { value: PriceLevel; label: string }[] =
  Object.values(PriceLevel).map(v => ({
    value: v,
    label: PRICE_LEVEL_LABEL[v]
  }));
