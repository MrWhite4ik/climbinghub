import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  checkAscentRules,
  createAscentSchema,
  createLocationSchema,
  createSessionSchema,
  sessionRangeSchema,
  setPinSchema,
  updateLocationSchema,
  updateAscentSchema,
  updateSessionSchema,
  validateGradeFor,
} from './schemas.js';

/** Paths and messages of every problem, e.g. ["attempts: A flash is done in one attempt."]. */
function problems(schema: z.ZodType, input: unknown): string[] {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

describe('createLocationSchema', () => {
  it('accepts a crag and trims its name', () => {
    expect(createLocationSchema.parse({ name: '  Bas Cuvier ', type: 'crag' })).toEqual({
      name: 'Bas Cuvier',
      type: 'crag',
    });
  });

  it('rejects an empty name and an unknown type', () => {
    expect(problems(createLocationSchema, { name: '  ', type: 'beach' })).toHaveLength(2);
  });
});

describe('createLocationSchema with a parent', () => {
  it('accepts a boulder inside a crag', () => {
    expect(createLocationSchema.parse({ name: ' Big Roof ', type: 'boulder', parentId: 'crag1' })).toEqual({
      name: 'Big Roof',
      type: 'boulder',
      parentId: 'crag1',
    });
  });

  it('knows every kind of place', () => {
    for (const type of ['area', 'crag', 'sector', 'boulder', 'wall', 'gym', 'board']) {
      expect(problems(createLocationSchema, { name: 'x', type })).toEqual([]);
    }
  });
});

describe('updateLocationSchema', () => {
  it('changes who sees where a place is, and the sensitive flag', () => {
    expect(updateLocationSchema.parse({ visibility: 'private', sensitive: true })).toEqual({
      visibility: 'private',
      sensitive: true,
    });
  });

  it('needs at least one change and knows the visibilities', () => {
    expect(problems(updateLocationSchema, {})).toEqual([': Change at least one field.']);
    expect(problems(updateLocationSchema, { visibility: 'friends' })).toHaveLength(1);
  });
});

describe('setPinSchema', () => {
  it('accepts a GPS pin with its accuracy', () => {
    expect(setPinSchema.parse({ lat: 48.4465, lng: 2.6364, accuracyM: 4.5 })).toEqual({
      lat: 48.4465,
      lng: 2.6364,
      accuracyM: 4.5,
    });
  });

  it('accepts a pin placed on the map, without an accuracy', () => {
    expect(setPinSchema.parse({ lat: -17, lng: -180 })).toEqual({ lat: -17, lng: -180 });
  });

  it('accepts visibility and the sensitive-access flag', () => {
    expect(setPinSchema.parse({ lat: 0, lng: 0, visibility: 'public', sensitive: true })).toEqual({
      lat: 0,
      lng: 0,
      visibility: 'public',
      sensitive: true,
    });
  });

  it('rejects coordinates outside the globe', () => {
    expect(problems(setPinSchema, { lat: 90.1, lng: 0 })).toEqual(['lat: Latitude must be between -90 and 90.']);
    expect(problems(setPinSchema, { lat: 0, lng: -180.1 })).toEqual(['lng: Longitude must be between -180 and 180.']);
    expect(problems(setPinSchema, { lat: '48', lng: Number.NaN })).toHaveLength(2);
  });

  it('rejects an accuracy that is not a positive distance up to 10 km', () => {
    expect(problems(setPinSchema, { lat: 0, lng: 0, accuracyM: 0 })).toEqual([
      'accuracyM: Accuracy must be more than 0 and at most 10000 m.',
    ]);
    expect(problems(setPinSchema, { lat: 0, lng: 0, accuracyM: 10_001 })).toHaveLength(1);
  });

  it('rejects an unknown visibility', () => {
    expect(problems(setPinSchema, { lat: 0, lng: 0, visibility: 'everyone' })).toHaveLength(1);
  });
});

describe('createSessionSchema', () => {
  const valid = { date: '2026-12-06', timeZone: 'Europe/Paris', locationId: 'loc1' };

  it('accepts a session', () => {
    expect(createSessionSchema.parse({ ...valid, durationMinutes: 150, notes: ' good day ' })).toEqual({
      ...valid,
      durationMinutes: 150,
      notes: 'good day',
    });
  });

  it.each([
    ['2026-02-30', 'a date that does not exist'],
    ['06/12/2026', 'another date format'],
    ['2026-12-6', 'a missing leading zero'],
  ])('rejects %s (%s)', (date) => {
    expect(problems(createSessionSchema, { ...valid, date })).toEqual(['date: Use a real date as YYYY-MM-DD.']);
  });

  it('rejects an unknown time zone', () => {
    expect(problems(createSessionSchema, { ...valid, timeZone: 'Mars/Olympus' })).toEqual([
      'timeZone: Unknown time zone.',
    ]);
  });

  it('rejects a session longer than a day', () => {
    expect(problems(createSessionSchema, { ...valid, durationMinutes: 1441 })).toHaveLength(1);
  });
});

describe('createAscentSchema', () => {
  const newBoulder = { name: 'La Marie-Rose', discipline: 'boulder', grade: '6a' };

  it('accepts a new climb and reads its grade', () => {
    const ascent = createAscentSchema.parse({ newClimb: newBoulder, style: 'redpoint', attempts: 3 });
    expect(ascent).toEqual({ newClimb: { ...newBoulder, grade: '6A' }, style: 'redpoint', attempts: 3 });
  });

  it('puts a new climb on a boulder inside the session’s place', () => {
    const ascent = createAscentSchema.parse({ newClimb: { ...newBoulder, locationId: 'boulder1' }, style: 'flash' });
    expect(ascent.newClimb).toEqual({ ...newBoulder, grade: '6A', locationId: 'boulder1' });
  });

  it('accepts an existing climb by id', () => {
    expect(createAscentSchema.parse({ climbId: 'c1', style: 'flash' })).toEqual({
      climbId: 'c1',
      style: 'flash',
      attempts: 1,
    });
  });

  it('needs either an existing climb or a new one, not both', () => {
    expect(problems(createAscentSchema, { style: 'flash' })).toHaveLength(1);
    expect(problems(createAscentSchema, { climbId: 'c1', newClimb: newBoulder, style: 'flash' })).toHaveLength(1);
  });

  it('rejects a grade that does not fit the discipline', () => {
    expect(problems(createAscentSchema, { newClimb: { ...newBoulder, grade: '5.11a' }, style: 'repeat' })).toEqual([
      'newClimb.grade: Not a boulder grade we know.',
    ]);
  });

  it('reads route grades for routes', () => {
    const ascent = createAscentSchema.parse({
      newClimb: { name: 'Biographie', discipline: 'sport', grade: '9A+' },
      style: 'redpoint',
      attempts: 40,
    });
    expect(ascent).toMatchObject({ newClimb: { grade: '9a+' } });
  });

  it('allows only one attempt for a flash or an onsight', () => {
    expect(problems(createAscentSchema, { climbId: 'c1', style: 'flash', attempts: 3 })).toEqual([
      'attempts: A flash or onsight is done in one attempt.',
    ]);
  });

  it('takes grade suggestions only from sends', () => {
    expect(problems(createAscentSchema, { climbId: 'c1', style: 'attempt', attempts: 5, suggestedGrade: '7A' })).toEqual(
      ['suggestedGrade: Only a send can suggest a grade.'],
    );
  });

  it('checks a suggested grade against the new climb’s discipline', () => {
    expect(
      problems(createAscentSchema, { newClimb: newBoulder, style: 'flash', suggestedGrade: '6c/7a' }),
    ).toEqual(['suggestedGrade: A slash grade needs two neighbouring grades.']);
    expect(
      createAscentSchema.parse({ newClimb: newBoulder, style: 'flash', suggestedGrade: '6a+' }),
    ).toMatchObject({ suggestedGrade: '6A+' });
  });

  it('keeps ratings between 1 and 5 stars', () => {
    expect(problems(createAscentSchema, { climbId: 'c1', style: 'repeat', rating: 6 })).toHaveLength(1);
    expect(createAscentSchema.parse({ climbId: 'c1', style: 'repeat', rating: 5 })).toMatchObject({ rating: 5 });
  });
});

describe('validateGradeFor', () => {
  it('returns the canonical grade or a message', () => {
    expect(validateGradeFor(' v4/5 ', 'boulder')).toEqual({ ok: true, label: 'V4/5' });
    expect(validateGradeFor('7z', 'route')).toEqual({ ok: false, message: 'Not a route grade we know.' });
  });
});

describe('sessionRangeSchema', () => {
  it('accepts an optional from/to range', () => {
    expect(sessionRangeSchema.parse({})).toEqual({});
    expect(sessionRangeSchema.parse({ from: '2026-01-01', to: '2026-12-31' })).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    });
  });

  it('rejects a range that ends before it starts', () => {
    expect(problems(sessionRangeSchema, { from: '2026-12-31', to: '2026-01-01' })).toEqual([
      'to: The end date is before the start date.',
    ]);
  });
});

describe('updateSessionSchema', () => {
  it('accepts any subset of fields, and null to clear optional ones', () => {
    expect(updateSessionSchema.parse({})).toEqual({});
    expect(updateSessionSchema.parse({ notes: null, durationMinutes: null, date: '2026-12-07' })).toEqual({
      notes: null,
      durationMinutes: null,
      date: '2026-12-07',
    });
  });

  it('uses the same rules as creating a session', () => {
    expect(problems(updateSessionSchema, { date: '2026-02-30' })).toEqual(['date: Use a real date as YYYY-MM-DD.']);
  });
});

describe('updateAscentSchema', () => {
  it('accepts any subset of fields, and null to clear optional ones', () => {
    expect(updateAscentSchema.parse({ style: 'redpoint', attempts: 4, suggestedGrade: null, rating: null })).toEqual({
      style: 'redpoint',
      attempts: 4,
      suggestedGrade: null,
      rating: null,
    });
  });

  it('does not allow moving an ascent to another climb', () => {
    expect(updateAscentSchema.parse({ climbId: 'c2', notes: 'x' })).toEqual({ notes: 'x' });
  });
});

describe('checkAscentRules', () => {
  it('passes a valid send and returns the canonical suggested grade', () => {
    expect(checkAscentRules({ style: 'redpoint', attempts: 3, suggestedGrade: '7c' }, 'boulder')).toEqual({
      problems: [],
      suggestedGrade: '7C',
    });
  });

  it('lists every broken rule with its field', () => {
    expect(checkAscentRules({ style: 'flash', attempts: 2 }, 'boulder').problems).toEqual([
      { field: 'attempts', message: 'A flash or onsight is done in one attempt.' },
    ]);
    expect(checkAscentRules({ style: 'attempt', attempts: 2, suggestedGrade: '7A' }, 'boulder').problems).toEqual([
      { field: 'suggestedGrade', message: 'Only a send can suggest a grade.' },
    ]);
    expect(checkAscentRules({ style: 'repeat', attempts: 1, suggestedGrade: 'V5' }, 'route').problems).toEqual([
      { field: 'suggestedGrade', message: 'Not a route grade we know.' },
    ]);
  });

  it('skips the grade check when the family is not known yet', () => {
    expect(checkAscentRules({ style: 'repeat', attempts: 1, suggestedGrade: 'anything' })).toEqual({
      problems: [],
      suggestedGrade: 'anything',
    });
  });
});
