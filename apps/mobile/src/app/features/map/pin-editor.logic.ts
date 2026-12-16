import {
  distanceMetres,
  type AveragedFix,
  type LatLng,
  type LocationVisibility,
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
