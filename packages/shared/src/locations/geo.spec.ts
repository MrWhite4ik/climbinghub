import { describe, expect, it } from 'vitest';
import { averageFixes, circlePolygon, distanceMetres, roundCoordinate, type GeoFix, type LatLng } from './geo.js';

/** A public sample spot (Bas Cuvier, Fontainebleau). */
const BASE: LatLng = { lat: 48.4465, lng: 2.6364 };

/** A point `north` and `east` metres away from `from` (fine at boulder scale). */
function offset(from: LatLng, north: number, east: number): LatLng {
  const metresPerDegree = 111_195;
  return {
    lat: from.lat + north / metresPerDegree,
    lng: from.lng + east / (metresPerDegree * Math.cos((from.lat * Math.PI) / 180)),
  };
}

function fix(north: number, east: number, accuracyM: number, from = BASE): GeoFix {
  return { ...offset(from, north, east), accuracyM };
}

describe('distanceMetres', () => {
  it('is zero for the same point', () => {
    expect(distanceMetres(BASE, BASE)).toBe(0);
  });

  it('measures short distances to within centimetres', () => {
    expect(distanceMetres(BASE, offset(BASE, 30, 0))).toBeCloseTo(30, 1);
    expect(distanceMetres(BASE, offset(BASE, 0, 40))).toBeCloseTo(40, 1);
    expect(distanceMetres(BASE, offset(BASE, 30, 40))).toBeCloseTo(50, 1);
  });

  it('measures long distances on the sphere (equator to pole is a quarter circle)', () => {
    expect(distanceMetres({ lat: 0, lng: 0 }, { lat: 90, lng: 0 })).toBeCloseTo((Math.PI * 6_371_008.8) / 2, 3);
    expect(distanceMetres({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111_195.08, 1);
  });

  it('goes the short way across the antimeridian', () => {
    expect(distanceMetres({ lat: -17, lng: 179.9999 }, { lat: -17, lng: -179.9999 })).toBeLessThan(25);
  });
});

describe('averageFixes', () => {
  it('returns null when there are no usable readings', () => {
    expect(averageFixes([])).toBeNull();
    expect(
      averageFixes([
        { lat: Number.NaN, lng: 2, accuracyM: 5 },
        { lat: 48, lng: 2, accuracyM: 0 },
        { lat: 91, lng: 2, accuracyM: 5 },
        { lat: 48, lng: 181, accuracyM: 5 },
        { lat: 48, lng: 2, accuracyM: Number.POSITIVE_INFINITY },
      ]),
    ).toBeNull();
  });

  it('returns a single reading as it is', () => {
    expect(averageFixes([{ ...BASE, accuracyM: 6 }])).toEqual({ ...BASE, accuracyM: 6, used: 1, rejected: 0 });
  });

  it('ignores unusable readings next to good ones', () => {
    const result = averageFixes([{ ...BASE, accuracyM: 5 }, { lat: Number.NaN, lng: 2, accuracyM: 5 }]);
    expect(result).toMatchObject({ used: 1, rejected: 0 });
  });

  it('returns exactly the position when every reading is the same', () => {
    const same = { lat: 41.7, lng: 44.8, accuracyM: 4 };
    expect(averageFixes([same, same, same])).toEqual({ ...same, used: 3, rejected: 0 });
  });

  it('averages readings of equal accuracy to their centre', () => {
    const result = averageFixes([fix(4, 0, 5), fix(-4, 0, 5), fix(0, 4, 5), fix(0, -4, 5)]);
    expect(result).not.toBeNull();
    expect(distanceMetres(result!, BASE)).toBeLessThan(0.01);
    expect(result!.used).toBe(4);
  });

  it('gives more precise readings more weight', () => {
    // Weights 1/4² and 1/12²: the average sits 1 m from the precise reading.
    const result = averageFixes([fix(0, 0, 4), fix(10, 0, 12)]);
    expect(distanceMetres(result!, offset(BASE, 1, 0))).toBeLessThan(0.01);
  });

  it('drops a reading that jumps far away from the others', () => {
    const cluster = [fix(1, 0, 5), fix(-1, 1, 5), fix(0, -1, 5), fix(2, 2, 5), fix(-2, -1, 5), fix(1, -2, 5)];
    const result = averageFixes([...cluster, fix(80, 60, 4)]);
    expect(result).toMatchObject({ used: 6, rejected: 1 });
    expect(distanceMetres(result!, BASE)).toBeLessThan(1);
  });

  it('keeps every reading when they are all close together', () => {
    const result = averageFixes([fix(10, 0, 5), fix(-10, 0, 5), fix(0, 10, 5), fix(0, -10, 5)]);
    expect(result).toMatchObject({ used: 4, rejected: 0 });
  });

  it('never claims more accuracy than the best single reading', () => {
    // GPS errors over half a minute are correlated, so averaging
    // identical readings does not make the position any surer.
    const result = averageFixes(Array.from({ length: 25 }, () => fix(0, 0, 5)));
    expect(result!.accuracyM).toBe(5);
  });

  it('widens the accuracy circle when the readings are spread out', () => {
    // Accuracy is a 95% radius, so the spread is reported as 2DRMS: twice
    // the root mean square distance (10 m here) from the average.
    const result = averageFixes([fix(10, 0, 5), fix(-10, 0, 5), fix(0, 10, 5), fix(0, -10, 5)]);
    expect(result!.accuracyM).toBeCloseTo(20, 1);
  });

  it('averages across the antimeridian without jumping to the other side of the world', () => {
    const result = averageFixes([
      { lat: -17, lng: 179.9999, accuracyM: 5 },
      { lat: -17, lng: -179.9999, accuracyM: 5 },
    ]);
    expect(Math.abs(result!.lng)).toBeCloseTo(180, 3);
    expect(result!.lng).toBeGreaterThanOrEqual(-180);
    expect(result!.lng).toBeLessThanOrEqual(180);
  });
});

describe('roundCoordinate', () => {
  it('keeps 7 decimals: about 1 cm, finer than any phone GPS', () => {
    expect(roundCoordinate(48.446512345678)).toBe(48.4465123);
    expect(roundCoordinate(-17.00000006)).toBe(-17.0000001);
    expect(roundCoordinate(2.6364)).toBe(2.6364);
  });

  it('keeps -180 and 180 at the ends of the range', () => {
    expect(roundCoordinate(179.99999999)).toBe(180);
    expect(roundCoordinate(-180)).toBe(-180);
  });
});

describe('circlePolygon', () => {
  it('is a closed GeoJSON ring of [lng, lat] points', () => {
    const ring = circlePolygon(BASE, 10, 32);
    expect(ring).toHaveLength(33);
    expect(ring[0]).toEqual(ring[32]);
    expect(ring[0]![0]).toBeCloseTo(BASE.lng, 3);
    expect(ring[0]![1]).toBeGreaterThan(BASE.lat);
  });

  it('keeps every point at the radius from the centre', () => {
    for (const [lng, lat] of circlePolygon(BASE, 25)) {
      expect(distanceMetres(BASE, { lat, lng })).toBeCloseTo(25, 1);
    }
  });

  it('stays valid across the antimeridian', () => {
    const centre = { lat: -17, lng: 179.99999 };
    for (const [lng, lat] of circlePolygon(centre, 50, 16)) {
      expect(Math.abs(lng)).toBeLessThanOrEqual(180);
      expect(distanceMetres(centre, { lat, lng })).toBeCloseTo(50, 1);
    }
  });
});
