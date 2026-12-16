/** A point on the globe in degrees (WGS 84, as GPS and the map use). */
export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * One GPS reading: a position and its accuracy radius in metres, at 95%
 * confidence (the W3C Geolocation convention). Sources that report another
 * confidence level (Android: 68%) must be converted before they get here.
 */
export interface GeoFix extends LatLng {
  accuracyM: number;
}

/** The result of averaging readings: how many were used and how many were dropped. */
export interface AveragedFix extends GeoFix {
  used: number;
  rejected: number;
}

export interface AverageOptions {
  /**
   * A reading further than this many times the median accuracy from the
   * median position is treated as a jump and dropped. Default 3.
   */
  outlierFactor?: number;
}

/** Mean Earth radius (IUGG), in metres. */
const EARTH_RADIUS_M = 6_371_008.8;
const METRES_PER_DEGREE = (EARTH_RADIUS_M * Math.PI) / 180;

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Wraps a longitude, or a longitude difference, into [-180, 180]. Values
 * already in range are returned untouched, so no rounding noise is added.
 */
function wrapLongitude(degrees: number): number {
  if (degrees >= -180 && degrees <= 180) return degrees;
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

/** Great-circle distance in metres (haversine). */
export function distanceMetres(a: LatLng, b: LatLng): number {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function isUsable(fix: GeoFix): boolean {
  return (
    Number.isFinite(fix.lat) &&
    Number.isFinite(fix.lng) &&
    Number.isFinite(fix.accuracyM) &&
    Math.abs(fix.lat) <= 90 &&
    Math.abs(fix.lng) <= 180 &&
    fix.accuracyM > 0
  );
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** A reading in metres north and east of a reference point. */
interface LocalFix {
  north: number;
  east: number;
  accuracyM: number;
}

/**
 * Combines GPS readings taken over a short time (20–30 s while standing at
 * a boulder) into one position.
 *
 * - Unusable readings (out of range, no accuracy) are ignored.
 * - Readings that jump far from the others are dropped: the distance is
 *   measured from the median position, which one bad reading cannot drag.
 * - The rest are averaged, each weighted by 1 / accuracy².
 * - The accuracy is never better than the best single reading: GPS errors
 *   over half a minute are correlated, so averaging them does not shrink
 *   the error the way independent samples would. When the readings are
 *   spread out, their spread is the accuracy instead, as 2DRMS (twice the
 *   root mean square distance from the average): the standard GPS measure
 *   for a circle of about 95%, the same level as the readings' own accuracy.
 *
 * Works in a flat local frame around the first reading, which is exact
 * enough at boulder scale and safe across the antimeridian.
 * Returns null when no reading is usable.
 */
export function averageFixes(fixes: readonly GeoFix[], options: AverageOptions = {}): AveragedFix | null {
  const usable = fixes.filter(isUsable);
  if (usable.length === 0) return null;
  if (usable.length === 1) {
    const [only] = usable as [GeoFix];
    return { lat: only.lat, lng: only.lng, accuracyM: only.accuracyM, used: 1, rejected: 0 };
  }

  const reference = usable[0]!;
  const metresPerDegreeEast = METRES_PER_DEGREE * Math.max(Math.cos(radians(reference.lat)), 1e-6);
  const local: LocalFix[] = usable.map((fix) => ({
    north: (fix.lat - reference.lat) * METRES_PER_DEGREE,
    east: wrapLongitude(fix.lng - reference.lng) * metresPerDegreeEast,
    accuracyM: fix.accuracyM,
  }));

  const centre = { north: median(local.map((f) => f.north)), east: median(local.map((f) => f.east)) };
  const limit = (options.outlierFactor ?? 3) * median(local.map((f) => f.accuracyM));
  const close = local.filter((f) => Math.hypot(f.north - centre.north, f.east - centre.east) <= limit);
  const kept = close.length > 0 ? close : local;

  let weightSum = 0;
  let north = 0;
  let east = 0;
  for (const fix of kept) {
    const weight = 1 / fix.accuracyM ** 2;
    weightSum += weight;
    north += weight * fix.north;
    east += weight * fix.east;
  }
  north /= weightSum;
  east /= weightSum;

  let spreadSquared = 0;
  for (const fix of kept) {
    spreadSquared += ((fix.north - north) ** 2 + (fix.east - east) ** 2) / fix.accuracyM ** 2;
  }
  const twoDrms = 2 * Math.sqrt(spreadSquared / weightSum);
  const best = Math.min(...kept.map((f) => f.accuracyM));

  return {
    lat: reference.lat + north / METRES_PER_DEGREE,
    lng: wrapLongitude(reference.lng + east / metresPerDegreeEast),
    accuracyM: Math.max(best, twoDrms),
    used: kept.length,
    rejected: local.length - kept.length,
  };
}

/**
 * Rounds a latitude or longitude to 7 decimals (about 1 cm). Phone GPS is
 * good to metres, so more digits would only suggest precision we don't have.
 */
export function roundCoordinate(degrees: number): number {
  return Math.round(degrees * 1e7) / 1e7;
}

/**
 * A circle of `radiusM` metres around `centre`, as a closed GeoJSON ring of
 * [longitude, latitude] points (first point repeated at the end). Used to
 * draw a pin's accuracy circle. Each point is exactly `radiusM` away on the
 * sphere, and longitudes stay in [-180, 180].
 */
export function circlePolygon(centre: LatLng, radiusM: number, steps = 64): [number, number][] {
  const lat1 = radians(centre.lat);
  const lng1 = radians(centre.lng);
  const angle = radiusM / EARTH_RADIUS_M;
  const ring: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const bearing = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angle) + Math.cos(lat1) * Math.sin(angle) * Math.cos(bearing));
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angle) * Math.cos(lat1),
        Math.cos(angle) - Math.sin(lat1) * Math.sin(lat2),
      );
    ring.push([wrapLongitude((lng2 * 180) / Math.PI), (lat2 * 180) / Math.PI]);
  }
  ring.push([...ring[0]!]);
  return ring;
}
