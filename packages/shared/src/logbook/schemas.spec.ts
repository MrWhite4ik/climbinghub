import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  createAscentSchema,
  createLocationSchema,
  createSessionSchema,
  sessionRangeSchema,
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
