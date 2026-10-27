import { PriceLevel } from '../price-level.enum';
import { SpaceType } from '../space-type.enum';


export enum CoveredFilter {
  ALL = 'all',
  COVERED = 'indoor',
  OUTDOOR = 'outdoor'
}


export interface SpaceFiltersDto {
  types: SpaceType[];
  districts: string[];
  minCapacity: number;
  covered: CoveredFilter;
  priceLevels: PriceLevel[];
  services: string[];
}


export function emptyFilters(): SpaceFiltersDto {
  return {
    types: [],
    districts: [],
    minCapacity: 0,
    covered: CoveredFilter.ALL,
    priceLevels: [],
    services: []
  };
}
