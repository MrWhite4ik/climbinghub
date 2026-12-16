import type { AveragedFix } from '@climbinghub/shared';

import { inheritedRestriction, pinRequest, startView } from './pin-editor.logic';

const gps: AveragedFix = { lat: 41.7123456, lng: 44.7987654, accuracyM: 4.26, used: 20, rejected: 1 };
const choices = { visibility: 'public', sensitive: false } as const;

describe('pinRequest', () => {
  it('sends the GPS accuracy when the pin sits where GPS put it', () => {
    expect(pinRequest({ lat: 41.7123456, lng: 44.7987654 }, gps, choices)).toEqual({
      lat: 41.7123456,
      lng: 44.7987654,
      accuracyM: 4.3,
      visibility: 'public',
      sensitive: false,
    });
  });

  it('still counts as the GPS position after a tiny map wobble (under half a metre)', () => {
    expect(pinRequest({ lat: 41.7123476, lng: 44.7987654 }, gps, choices)).toHaveProperty('accuracyM');
  });

  it('leaves the accuracy out once the pin was moved by hand', () => {
    expect(pinRequest({ lat: 41.7124, lng: 44.7987654 }, gps, choices)).not.toHaveProperty('accuracyM');
  });

  it('leaves the accuracy out for a pin placed on the map without GPS', () => {
    expect(pinRequest({ lat: 41.7, lng: 44.8 }, null, { visibility: 'private', sensitive: true })).toEqual({
      lat: 41.7,
      lng: 44.8,
      visibility: 'private',
      sensitive: true,
    });
  });
});

describe('inheritedRestriction', () => {
  const access = (own: object, effective: object) => ({
    visibility: 'public' as const,
    sensitive: false,
    ...own,
    effective: { visibility: 'public' as const, sensitive: false, ...effective },
  });

  it('is nothing when the place decides for itself', () => {
    expect(inheritedRestriction(access({}, {}))).toBeNull();
    expect(inheritedRestriction(access({ sensitive: true }, { sensitive: true }))).toBeNull();
    expect(inheritedRestriction(undefined)).toBeNull();
  });

  it('names a stricter rule from a place above, sensitive first', () => {
    expect(inheritedRestriction(access({}, { sensitive: true, visibility: 'private' }))).toBe('sensitive');
    expect(inheritedRestriction(access({}, { visibility: 'private' }))).toBe('private');
    expect(inheritedRestriction(access({ visibility: 'crew' }, { visibility: 'private' }))).toBe('private');
    expect(inheritedRestriction(access({}, { visibility: 'crew' }))).toBe('crew');
  });
});

describe('startView', () => {
  const pin = (lat: number, lng: number) => ({ lat, lng, placedAt: '2026-12-16T10:00:00Z' });

  it('starts on the place’s own pin, close enough to see single boulders', () => {
    expect(startView({ pin: pin(41.7, 44.8) }, { pin: pin(1, 1) })).toEqual({
      centre: { lat: 41.7, lng: 44.8 },
      zoom: 19,
      fromParent: false,
    });
  });

  it('starts a new boulder on its crag’s pin, a little wider', () => {
    expect(startView({}, { pin: pin(42.29, 43.28) })).toEqual({
      centre: { lat: 42.29, lng: 43.28 },
      zoom: 18,
      fromParent: true,
    });
  });

  it('shows the whole region when nothing is pinned yet', () => {
    expect(startView({}, null)).toEqual({ centre: { lat: 46, lng: 10 }, zoom: 3, fromParent: false });
  });
});
