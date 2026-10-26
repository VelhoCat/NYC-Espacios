import { PriceLevel } from '../price-level.enum';
import { SpaceType } from '../space-type.enum';

export interface SpaceFormData {
  name: string;
  type: SpaceType;
  district: string;
  address: string;
  capacity: number;
  isCovered: boolean;
  hourlyRate: number;
  priceLevel: PriceLevel;
  services: string[];
  description: string;
  photoUrl: string;
  rules: string;
  openingTime: string;
  closingTime: string;
  /** HU-14: días en que el espacio acepta reservas (1 = lunes … 5 = viernes). */
  availableDays: number[];
}

export function emptySpaceForm(): SpaceFormData {
  return {
    name: '',
    type: SpaceType.COMMUNITY_HALL,
    district: 'Manhattan',
    address: '',
    capacity: 50,
    isCovered: true,
    hourlyRate: 0,
    priceLevel: PriceLevel.FREE,
    services: [],
    description: '',
    photoUrl: '',
    rules: '',
    openingTime: '08:00',
    closingTime: '22:00',
    availableDays: [1, 2, 3, 4, 5]
  };
}
