/**
 * Who may see a location's coordinates. Places are shared, so new pins are
 * public; a creator can keep a spot to their crew or to themselves.
 */
export const LOCATION_VISIBILITIES = ['public', 'crew', 'private'] as const;
export type LocationVisibility = (typeof LOCATION_VISIBILITIES)[number];

export const DEFAULT_LOCATION_VISIBILITY: LocationVisibility = 'public';

/** What the coordinate rule needs to know about a location. */
export interface CoordinateAccess {
  createdBy: string;
  visibility: LocationVisibility;
  /** A sensitive-access area (e.g. landowner restrictions): coordinates never go to anyone else. */
  sensitive: boolean;
}

/**
 * Whether a viewer may see a location's coordinates. The person who placed
 * the pin always may. Everyone else only sees public pins that are not
 * sensitive; crew-only pins stay hidden until crews exist (phase 6).
 */
export function canSeeCoordinates(location: CoordinateAccess, viewerId: string | undefined): boolean {
  if (viewerId !== undefined && viewerId === location.createdBy) return true;
  return location.visibility === 'public' && !location.sensitive;
}
