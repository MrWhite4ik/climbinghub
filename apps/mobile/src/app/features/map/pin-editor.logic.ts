import {
  distanceMetres,
  type AveragedFix,
  type LatLng,
  type LocationAccessDto,
  type LocationVisibility,
  type PinDto,
  type SetPinInput,
} from '@climbinghub/shared';

/** Closer than this to the GPS average, the pin still counts as placed by GPS. */
const SAME_PLACE_M = 0.5;

export interface PinChoices {
  visibility: LocationVisibility;
  sensitive: boolean;
}

/**
 * The request that saves a pin at the map's crosshair. The GPS accuracy is
 * only sent while the pin is where GPS put it: once moved by hand, the GPS
 * accuracy no longer describes it.
 */
export function pinRequest(centre: LatLng, gps: AveragedFix | null, choices: PinChoices): SetPinInput {
  const fromGps = gps !== null && distanceMetres(centre, gps) <= SAME_PLACE_M;
  return {
    lat: centre.lat,
    lng: centre.lng,
    ...(fromGps && { accuracyM: Math.round(gps.accuracyM * 10) / 10 }),
    visibility: choices.visibility,
    sensitive: choices.sensitive,
  };
}

/**
 * A stricter rule this place gets from a place above it, if any: the
 * editor explains it, since the place's own choice no longer decides.
 */
export function inheritedRestriction(access: LocationAccessDto | undefined): 'sensitive' | 'private' | 'crew' | null {
  if (!access) return null;
  if (access.effective.sensitive && !access.sensitive) return 'sensitive';
  const rank: Record<LocationVisibility, number> = { public: 0, crew: 1, private: 2 };
  const effective = access.effective.visibility;
  return rank[effective] > rank[access.visibility] && effective !== 'public' ? effective : null;
}

/** Close enough to see single boulders. */
export const PIN_ZOOM = 19;
/** Around a crag's pin: its boulders are close by. */
const PARENT_ZOOM = 18;

/**
 * Where the pin editor opens: on the place's own pin; for a place without
 * one, on its parent's pin (a new boulder next to its crag); otherwise on
 * the whole region.
 */
export function startView(
  place: { pin?: PinDto },
  parent: { pin?: PinDto } | null,
): { centre: LatLng; zoom: number; fromParent: boolean } {
  if (place.pin) return { centre: { lat: place.pin.lat, lng: place.pin.lng }, zoom: PIN_ZOOM, fromParent: false };
  if (parent?.pin) return { centre: { lat: parent.pin.lat, lng: parent.pin.lng }, zoom: PARENT_ZOOM, fromParent: true };
  return { centre: { lat: 46, lng: 10 }, zoom: 3, fromParent: false };
}
