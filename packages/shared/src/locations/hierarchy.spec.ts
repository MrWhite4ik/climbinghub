import { describe, expect, it } from 'vitest';
import { LOCATION_TYPES, type LocationType } from '../logbook/model.js';
import {
  checkParent,
  childTypes,
  effectiveAccess,
  isPinnable,
  isVenue,
  isWithin,
  MAX_DEPTH,
  type Access,
} from './hierarchy.js';

const top = (type: LocationType) => ({ type, depth: 1 });

describe('checkParent', () => {
  it('lets areas, crags, gyms and boards stand on their own', () => {
    for (const type of ['area', 'crag', 'gym', 'board'] as const) {
      expect(checkParent(type, null)).toEqual({ ok: true });
    }
  });

  it('nests regions, crags in areas, sectors in crags', () => {
    expect(checkParent('area', top('area'))).toEqual({ ok: true });
    expect(checkParent('crag', top('area'))).toEqual({ ok: true });
    expect(checkParent('sector', top('crag'))).toEqual({ ok: true });
  });

  it('puts boulders and walls in a crag or one of its sectors', () => {
    for (const type of ['boulder', 'wall'] as const) {
      expect(checkParent(type, top('crag'))).toEqual({ ok: true });
      expect(checkParent(type, { type: 'sector', depth: 2 })).toEqual({ ok: true });
    }
  });

  it('needs a parent for sectors, boulders and walls', () => {
    expect(checkParent('sector', null)).toEqual({ ok: false, message: 'A sector belongs to a crag.' });
    expect(checkParent('boulder', null)).toEqual({ ok: false, message: 'A boulder belongs to a crag or a sector.' });
    expect(checkParent('wall', null)).toEqual({ ok: false, message: 'A wall belongs to a crag or a sector.' });
  });

  it('refuses a parent of the wrong kind', () => {
    expect(checkParent('crag', top('crag'))).toEqual({ ok: false, message: 'A crag belongs to an area, or stands on its own.' });
    expect(checkParent('sector', top('area'))).toEqual({ ok: false, message: 'A sector belongs to a crag.' });
    expect(checkParent('boulder', top('area'))).toEqual({ ok: false, message: 'A boulder belongs to a crag or a sector.' });
    expect(checkParent('boulder', { type: 'boulder', depth: 2 })).toMatchObject({ ok: false });
    expect(checkParent('area', top('crag'))).toEqual({ ok: false, message: 'An area belongs to another area, or stands on its own.' });
  });

  it('keeps gyms and boards at the top', () => {
    expect(checkParent('gym', top('area'))).toEqual({ ok: false, message: 'A gym stands on its own.' });
    expect(checkParent('board', top('gym'))).toEqual({ ok: false, message: 'A board stands on its own.' });
  });

  it('has a rule for every kind of place', () => {
    for (const type of LOCATION_TYPES) {
      expect(checkParent(type, null)).toHaveProperty('ok');
    }
  });

  it(`stops at ${MAX_DEPTH} levels`, () => {
    expect(MAX_DEPTH).toBe(6);
    expect(checkParent('area', { type: 'area', depth: 5 })).toEqual({ ok: true });
    expect(checkParent('area', { type: 'area', depth: 6 })).toEqual({
      ok: false,
      message: 'Places can be nested at most 6 levels deep.',
    });
  });
});

describe('childTypes', () => {
  it('offers sectors, boulders and walls inside a crag', () => {
    expect(childTypes('crag')).toEqual(['sector', 'boulder', 'wall']);
  });

  it('offers boulders and walls inside a sector', () => {
    expect(childTypes('sector')).toEqual(['boulder', 'wall']);
  });

  it('offers crags and smaller areas inside an area', () => {
    expect(childTypes('area')).toEqual(['crag', 'area']);
  });

  it('offers nothing inside a boulder, wall, gym or board', () => {
    for (const type of ['boulder', 'wall', 'gym', 'board'] as const) {
      expect(childTypes(type)).toEqual([]);
    }
  });

  it('agrees with checkParent for every pair', () => {
    for (const parent of LOCATION_TYPES) {
      for (const child of LOCATION_TYPES) {
        expect(childTypes(parent).includes(child)).toBe(checkParent(child, top(parent)).ok);
      }
    }
  });
});

describe('isVenue', () => {
  it('lets a session take place at an area, crag, sector, gym or board', () => {
    expect(LOCATION_TYPES.filter(isVenue)).toEqual(['area', 'crag', 'sector', 'gym', 'board']);
  });
});

describe('isPinnable', () => {
  it('pins every kind of place except a training board', () => {
    expect(LOCATION_TYPES.filter((type) => !isPinnable(type))).toEqual(['board']);
  });
});

describe('isWithin', () => {
  const crag = 'crag-1';
  const boulder = { id: 'boulder-1', ancestors: ['area-1', crag, 'sector-1'] };

  it('counts the place itself and everything below it', () => {
    expect(isWithin(boulder, 'boulder-1')).toBe(true);
    expect(isWithin(boulder, crag)).toBe(true);
    expect(isWithin(boulder, 'area-1')).toBe(true);
  });

  it('does not count other places', () => {
    expect(isWithin(boulder, 'crag-2')).toBe(false);
    expect(isWithin({ id: crag, ancestors: ['area-1'] }, 'boulder-1')).toBe(false);
  });
});

describe('effectiveAccess', () => {
  const open: Access = { visibility: 'public', sensitive: false };

  it('is the place’s own access when nothing above restricts it', () => {
    expect(effectiveAccess({ visibility: 'crew', sensitive: false }, [open, open])).toEqual({
      visibility: 'crew',
      sensitive: false,
    });
  });

  it('takes the most restrictive visibility on the way down', () => {
    expect(effectiveAccess(open, [open, { visibility: 'private', sensitive: false }])).toMatchObject({
      visibility: 'private',
    });
    expect(effectiveAccess(open, [{ visibility: 'crew', sensitive: false }])).toMatchObject({ visibility: 'crew' });
    expect(effectiveAccess({ visibility: 'private', sensitive: false }, [{ visibility: 'crew', sensitive: false }])).toMatchObject({
      visibility: 'private',
    });
  });

  it('makes everything inside a sensitive area sensitive', () => {
    expect(effectiveAccess(open, [{ visibility: 'public', sensitive: true }, open])).toEqual({
      visibility: 'public',
      sensitive: true,
    });
  });

  it('works for a place at the top', () => {
    expect(effectiveAccess({ visibility: 'public', sensitive: true }, [])).toEqual({ visibility: 'public', sensitive: true });
  });
});
