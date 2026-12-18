import { LOCATION_TYPES } from '@climbinghub/shared';

import { climbLabel, formatPath, locationIcon } from './locations';
import { PLACE_ICONS, placeIconUrl } from './place-icons';

describe('locationIcon', () => {
  it('has our own icon for every kind of place', () => {
    for (const type of LOCATION_TYPES) {
      expect(locationIcon(type)).toBe(`place-${type}`);
      expect(PLACE_ICONS[type]).toMatch(/^<svg [^>]*viewBox="0 0 24 24"[^>]*>.*<\/svg>$/);
    }
  });

  it('draws with the text colour, so icons follow light and dark mode', () => {
    for (const type of LOCATION_TYPES) expect(PLACE_ICONS[type]).toContain('stroke="currentColor"');
  });

  it('serves each icon as a data URL that ion-icon can read', () => {
    // ion-icon parses ";utf8," data URLs as HTML and takes the <svg> inside,
    // so the SVG must be in the URL as plain text (as in Ionicons' own icons).
    for (const type of LOCATION_TYPES) {
      const url = placeIconUrl(type);
      expect(url.startsWith('data:image/svg+xml;utf8,<svg ')).toBe(true);
      const svg = new DOMParser().parseFromString(url, 'text/html').querySelector('svg');
      expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
    }
  });
});

describe('formatPath', () => {
  it('joins the places above, top first', () => {
    const path = [
      { id: 'a', name: 'Imereti', type: 'area' as const },
      { id: 'c', name: 'Chiatura', type: 'crag' as const },
    ];
    expect(formatPath(path)).toBe('Imereti › Chiatura');
  });

  it('is empty at the top', () => {
    expect(formatPath([])).toBe('');
    expect(formatPath(undefined)).toBe('');
  });
});

describe('climbLabel', () => {
  it('adds the wall angle for board climbs only', () => {
    expect(climbLabel({ name: 'La Marie-Rose' })).toBe('La Marie-Rose');
    expect(climbLabel({ name: 'Pebble Pusher', angle: 40 })).toBe('Pebble Pusher · 40°');
  });
});
