import { LOCATION_TYPES, type ClimbDto, type LocationType, type PlaceRefDto } from '@climbinghub/shared';
import { addIcons } from 'ionicons';

import { placeIconUrl } from './place-icons';

// Registered once, for every screen that shows a place: `place-crag`, `place-boulder`, …
addIcons(Object.fromEntries(LOCATION_TYPES.map((type) => [`place-${type}`, placeIconUrl(type)])));

/** The ion-icon name for a kind of place (our own icons, see `place-icons.ts`). */
export function locationIcon(type: LocationType): string {
  return `place-${type}`;
}

/** The places above one, top first: "Imereti › Chiatura". Empty at the top. */
export function formatPath(path: readonly PlaceRefDto[] | undefined): string {
  return (path ?? []).map((place) => place.name).join(' › ');
}

/** A climb's name, with the wall angle for board climbs: "Pebble Pusher · 40°". */
export function climbLabel(climb: Pick<ClimbDto, 'name' | 'angle'>): string {
  return climb.angle === undefined ? climb.name : `${climb.name} · ${climb.angle}°`;
}
