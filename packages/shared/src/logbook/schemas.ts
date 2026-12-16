import { z } from 'zod';
import { parseGrade, type GradeError, type GradeFamily } from '../grades/grades.js';
import { ASCENT_STYLES, DISCIPLINES, familyOf, isSend, LOCATION_TYPES, type AscentStyle } from './model.js';
import { LOCATION_VISIBILITIES } from '../locations/visibility.js';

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

/** A new place; `parentId` puts it inside another one (rules: `checkParent`). */
export const createLocationSchema = z.object({
  name,
  type: z.enum(LOCATION_TYPES),
  parentId: id.optional(),
});
export type CreateLocationInput = z.infer<typeof createLocationSchema>;

/** Who sees where a place is. Applies to everything inside it too. */
export const updateLocationSchema = z
  .object({
    visibility: z.enum(LOCATION_VISIBILITIES).optional(),
    sensitive: z.boolean().optional(),
  })
  .refine((input) => input.visibility !== undefined || input.sensitive !== undefined, 'Change at least one field.');
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;

const LATITUDE = 'Latitude must be between -90 and 90.';
const LONGITUDE = 'Longitude must be between -180 and 180.';
const ACCURACY = 'Accuracy must be more than 0 and at most 10000 m.';

/**
 * Sets or moves a location's pin. `accuracyM` comes from GPS; a pin placed
 * on the map has none. Visibility and the sensitive flag keep their current
 * values when left out (a new pin is public).
 */
export const setPinSchema = z.object({
  lat: z.number({ error: LATITUDE }).min(-90, LATITUDE).max(90, LATITUDE),
  lng: z.number({ error: LONGITUDE }).min(-180, LONGITUDE).max(180, LONGITUDE),
  accuracyM: z.number({ error: ACCURACY }).gt(0, ACCURACY).max(10_000, ACCURACY).optional(),
  visibility: z.enum(LOCATION_VISIBILITIES).optional(),
  sensitive: z.boolean().optional(),
});
export type SetPinInput = z.infer<typeof setPinSchema>;

export const createSessionSchema = z.object({
  date: localDateSchema,
  timeZone: z.string().refine(isTimeZone, 'Unknown time zone.'),
  locationId: id,
  durationMinutes: z.number().int().min(1).max(24 * 60).optional(),
  notes: notes.optional(),
});
export type CreateSessionInput = z.infer<typeof createSessionSchema>;

/** Editing a session: any subset of fields; `null` clears an optional one. */
export const updateSessionSchema = z.object({
  date: localDateSchema.optional(),
  timeZone: createSessionSchema.shape.timeZone.optional(),
  locationId: id.optional(),
  durationMinutes: z.number().int().min(1).max(24 * 60).nullable().optional(),
  notes: notes.nullable().optional(),
});
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;

const newClimbSchema = z
  .object({
    name,
    discipline: z.enum(DISCIPLINES),
    grade: gradeText,
    /** Its boulder or wall, inside the session's place; the session's place when left out. */
    locationId: id.optional(),
  })
  .transform((climb, ctx) => {
    const grade = validateGradeFor(climb.grade, familyOf(climb.discipline));
    if (!grade.ok) {
      ctx.addIssue({ code: 'custom', path: ['grade'], message: grade.message });
      return z.NEVER;
    }
    return { ...climb, grade: grade.label };
  });

export interface AscentRuleInput {
  style: AscentStyle;
  attempts: number;
  suggestedGrade?: string | undefined;
}

export interface AscentRuleProblem {
  field: 'attempts' | 'suggestedGrade';
  message: string;
}

/**
 * The rules every ascent must follow, used when creating and editing ascents
 * and by the app's form. Pass the climb's family to also check the suggested
 * grade; the result then holds its canonical spelling.
 */
export function checkAscentRules(
  ascent: AscentRuleInput,
  family?: GradeFamily,
): { problems: AscentRuleProblem[]; suggestedGrade?: string } {
  const problems: AscentRuleProblem[] = [];
  if ((ascent.style === 'flash' || ascent.style === 'onsight') && ascent.attempts !== 1) {
    problems.push({ field: 'attempts', message: 'A flash or onsight is done in one attempt.' });
  }
  let suggestedGrade = ascent.suggestedGrade;
  if (suggestedGrade !== undefined) {
    if (!isSend(ascent.style)) {
      problems.push({ field: 'suggestedGrade', message: 'Only a send can suggest a grade.' });
    } else if (family) {
      const grade = validateGradeFor(suggestedGrade, family);
      if (grade.ok) suggestedGrade = grade.label;
      else problems.push({ field: 'suggestedGrade', message: grade.message });
    }
  }
  return suggestedGrade === undefined ? { problems } : { problems, suggestedGrade };
}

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
    if ((ascent.climbId === undefined) === (ascent.newClimb === undefined)) {
      ctx.addIssue({ code: 'custom', path: [], message: 'Choose an existing climb or describe a new one.' });
      valid = false;
    }
    const family = ascent.newClimb ? familyOf(ascent.newClimb.discipline) : undefined;
    const rules = checkAscentRules(ascent, family);
    for (const problem of rules.problems) {
      ctx.addIssue({ code: 'custom', path: [problem.field], message: problem.message });
      valid = false;
    }
    if (!valid) return z.NEVER;
    return rules.suggestedGrade === undefined ? ascent : { ...ascent, suggestedGrade: rules.suggestedGrade };
  });
export type CreateAscentInput = z.infer<typeof createAscentSchema>;

/**
 * Editing an ascent: any subset of fields; `null` clears an optional one.
 * The climb can't change (delete and log again). The API checks the merged
 * result with `checkAscentRules`.
 */
export const updateAscentSchema = z.object({
  style: z.enum(ASCENT_STYLES).optional(),
  attempts: z.number().int().min(1).max(1000).optional(),
  suggestedGrade: gradeText.nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  notes: notes.nullable().optional(),
});
export type UpdateAscentInput = z.infer<typeof updateAscentSchema>;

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
