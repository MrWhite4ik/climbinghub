import type { AveragedFix } from '@climbinghub/shared';

import { pinRequest } from './pin-editor.logic';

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
