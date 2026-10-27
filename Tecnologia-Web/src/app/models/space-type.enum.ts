export enum SpaceType {
  SPORTS_COURT = 'cancha_deportiva',
  COMMUNITY_HALL = 'salon_comunitario',
  PLAZA = 'plaza',
  CULTURAL_CENTER = 'centro_cultural',
  BARBECUE_AREA = 'quincho',
  MEETING_ROOM = 'sala_reuniones'
}


export const SPACE_TYPE_LABEL: Record<SpaceType, string> = {
  [SpaceType.SPORTS_COURT]: 'Cancha Deportiva',
  [SpaceType.COMMUNITY_HALL]: 'Salón Comunitario',
  [SpaceType.PLAZA]: 'Plaza',
  [SpaceType.CULTURAL_CENTER]: 'Centro Cultural',
  [SpaceType.BARBECUE_AREA]: 'Quincho',
  [SpaceType.MEETING_ROOM]: 'Sala de Reuniones'
};

export const SPACE_TYPES: { value: SpaceType; label: string }[] =
  Object.values(SpaceType).map(v => ({
    value: v,
    label: SPACE_TYPE_LABEL[v]
  }));
