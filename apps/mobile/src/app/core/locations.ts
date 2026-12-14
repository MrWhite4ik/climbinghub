import type { ClimbDto, LocationType } from '@climbinghub/shared';
import { addIcons } from 'ionicons';
import { businessOutline, gridOutline, leafOutline } from 'ionicons/icons';

const ICONS: Record<LocationType, string> = {
  crag: 'leaf-outline',
  gym: 'business-outline',
  board: 'grid-outline',
};

// Registered once, for every screen that shows a location.
addIcons({ businessOutline, gridOutline, leafOutline });

/** The icon for a kind of location: a leaf for crags, a building for gyms, a grid for boards. */
export function locationIcon(type: LocationType): string {
  return ICONS[type];
}

/** A climb's name, with the wall angle for board climbs: "Pebble Pusher · 40°". */
export function climbLabel(climb: Pick<ClimbDto, 'name' | 'angle'>): string {
  return climb.angle === undefined ? climb.name : `${climb.name} · ${climb.angle}°`;
}
