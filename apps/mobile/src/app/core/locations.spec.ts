import { climbLabel, locationIcon } from './locations';

describe('locationIcon', () => {
  it('has an icon for every kind of location', () => {
    expect(locationIcon('crag')).toBe('leaf-outline');
    expect(locationIcon('gym')).toBe('business-outline');
    expect(locationIcon('board')).toBe('grid-outline');
  });
});

describe('climbLabel', () => {
  it('adds the wall angle for board climbs only', () => {
    expect(climbLabel({ name: 'La Marie-Rose' })).toBe('La Marie-Rose');
    expect(climbLabel({ name: 'Pebble Pusher', angle: 40 })).toBe('Pebble Pusher · 40°');
  });
});
