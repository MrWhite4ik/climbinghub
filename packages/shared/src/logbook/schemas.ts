import { z } from 'zod';
import { parseGrade, type GradeError, type GradeFamily } from '../grades/grades.js';
import { ASCENT_STYLES, DISCIPLINES, familyOf, isSend, LOCATION_TYPES } from './model.js';

/**
 * Validation for everything the app sends to the API. The API validates every
 * request with these; the app's forms can use the same rules.
 * Messages are English for now; they move to the app's text file with i18n.
 */

const GRADE_MESSAGES: Record<GradeError, (family: GradeFamily) => string> = {
  empty: () => 'Enter a grade.',
  unknown: (family) => `Not a ${family} grade we know.`,
  'not-adjacent': () => 'A slash grade needs two neighbouring grades.',
  'mixed-systems': () => 'Use the same scale on both sides of the slash.',
};

/** Checks a typed grade for a family and returns its canonical spelling. */
export function validateGradeFor(
  input: string,
  family: GradeFamily,
): { ok: true; label: string } | { ok: false; message: string } {
  const result = parseGrade(input, family);
  return result.ok ? { ok: true, label: result.grade.label } : { ok: false, message: GRADE_MESSAGES[result.reason](family) };
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const id = z.string().trim().min(1).max(64);
const name = z.string().trim().min(1, 'Enter a name.').max(120);
const notes = z.string().trim().max(2000);
const gradeText = z.string().trim().min(1, 'Enter a grade.').max(20);

/** A local calendar date: YYYY-MM-DD. */
export const localDateSchema = z.string().refine(isRealDate, 'Use a real date as YYYY-MM-DD.');

export const createLocationSchema = z.object({
  name,
  type: z.enum(LOCATION_TYPES),
});
export type CreateLocationInput = z.infer<typeof createLocationSchema>;

export const createSessionSchema = z.object({
  date: localDateSchema,
  timeZone: z.string().refine(isTimeZone, 'Unknown time zone.'),
  locationId: id,
  durationMinutes: z.number().int().min(1).max(24 * 60).optional(),
  notes: notes.optional(),
});
export type CreateSessionInput = z.infer<typeof createSessionSchema>;

const newClimbSchema = z
  .object({
    name,
    discipline: z.enum(DISCIPLINES),
    grade: gradeText,
  })
  .transform((climb, ctx) => {
    const grade = validateGradeFor(climb.grade, familyOf(climb.discipline));
    if (!grade.ok) {
      ctx.addIssue({ code: 'custom', path: ['grade'], message: grade.message });
      return z.NEVER;
    }
    return { ...climb, grade: grade.label };
  });

/**
 * One climb logged in a session: either an existing climb (`climbId`) or a
 * new one (`newClimb`, created at the session's location). The suggested
 * grade of an existing climb is checked by the API, which knows its
 * discipline.
 */
export const createAscentSchema = z
  .object({
    climbId: id.optional(),
    newClimb: newClimbSchema.optional(),
    style: z.enum(ASCENT_STYLES),
    attempts: z.number().int().min(1).max(1000).default(1),
    suggestedGrade: gradeText.optional(),
    rating: z.number().int().min(1).max(5).optional(),
    notes: notes.optional(),
  })
  .transform((ascent, ctx) => {
    let valid = true;
    const fail = (path: string[], message: string) => {
      ctx.addIssue({ code: 'custom', path, message });
      valid = false;
    };

    if ((ascent.climbId === undefined) === (ascent.newClimb === undefined)) {
      fail([], 'Choose an existing climb or describe a new one.');
    }
    if ((ascent.style === 'flash' || ascent.style === 'onsight') && ascent.attempts !== 1) {
      fail(['attempts'], 'A flash or onsight is done in one attempt.');
    }
    let suggestedGrade = ascent.suggestedGrade;
    if (suggestedGrade !== undefined) {
      if (!isSend(ascent.style)) {
        fail(['suggestedGrade'], 'Only a send can suggest a grade.');
      } else if (ascent.newClimb) {
        const grade = validateGradeFor(suggestedGrade, familyOf(ascent.newClimb.discipline));
        if (grade.ok) suggestedGrade = grade.label;
        else fail(['suggestedGrade'], grade.message);
      }
    }

    if (!valid) return z.NEVER;
    return suggestedGrade === undefined ? ascent : { ...ascent, suggestedGrade };
  });
export type CreateAscentInput = z.infer<typeof createAscentSchema>;

/** Query for listing sessions: an optional, inclusive date range. */
export const sessionRangeSchema = z
  .object({
    from: localDateSchema.optional(),
    to: localDateSchema.optional(),
  })
  .superRefine((range, ctx) => {
    if (range.from && range.to && range.to < range.from) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'The end date is before the start date.' });
    }
  });
export type SessionRangeInput = z.infer<typeof sessionRangeSchema>;
