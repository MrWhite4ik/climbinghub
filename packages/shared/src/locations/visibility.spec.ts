import { describe, expect, it } from 'vitest';
import { canSeeCoordinates, DEFAULT_LOCATION_VISIBILITY, type CoordinateAccess } from './visibility.js';

const OWNER = 'user-a';
const OTHER = 'user-b';

function location(overrides: Partial<CoordinateAccess> = {}): CoordinateAccess {
  return { createdBy: OWNER, visibility: 'private', sensitive: false, ...overrides };
}

describe('DEFAULT_LOCATION_VISIBILITY', () => {
  it('makes new pins public: places are shared with every climber', () => {
    expect(DEFAULT_LOCATION_VISIBILITY).toBe('public');
  });
});

describe('canSeeCoordinates', () => {
  it('always shows a pin to the person who placed it', () => {
    expect(canSeeCoordinates(location(), OWNER)).toBe(true);
    expect(canSeeCoordinates(location({ visibility: 'public', sensitive: true }), OWNER)).toBe(true);
  });

  it('hides a private spot from everyone else', () => {
    expect(canSeeCoordinates(location(), OTHER)).toBe(false);
  });

  it('hides crew-only pins until crews exist (phase 6)', () => {
    expect(canSeeCoordinates(location({ visibility: 'crew' }), OTHER)).toBe(false);
  });

  it('shows public pins to everyone', () => {
    expect(canSeeCoordinates(location({ visibility: 'public' }), OTHER)).toBe(true);
  });

  it('never shows a sensitive-access area to anyone else, even when public', () => {
    expect(canSeeCoordinates(location({ visibility: 'public', sensitive: true }), OTHER)).toBe(false);
  });

  it('shows nothing to an anonymous viewer unless public', () => {
    expect(canSeeCoordinates(location(), undefined)).toBe(false);
    expect(canSeeCoordinates(location({ visibility: 'public' }), undefined)).toBe(true);
  });
});
