import {
  checkAscentRules,
  convertGrade,
  familyOf,
  GRADE_SYSTEMS,
  parseGrade,
  validateGradeFor,
  type AscentDto,
  type AscentStyle,
  type Discipline,
  type LocationType,
  type PlaceRefDto,
  type UpdateAscentInput,
} from '@climbinghub/shared';

import type { AscentRequest } from '../../core/logbook-api.service';
import { TEXTS } from '../../texts';

/** Everything the climb form holds. Pure data, so the rules can be tested without a screen. */
export interface AscentFormValue {
  /** Log a climb from before (`existing`) or describe a new one. */
  source: 'existing' | 'new';
  climbId: string | null;
  /** Discipline of the chosen existing climb. */
  climbDiscipline: Discipline | null;
  name: string;
  discipline: Discipline;
  grade: string;
  /** The new climb's boulder or wall, inside the session's place (optional). */
  place: PlaceRefDto | null;
  style: AscentStyle;
  attempts: number;
  suggestedGrade: string;
  rating: number | null;
  notes: string;
}

export type AscentField = 'climb' | 'name' | 'grade' | 'attempts' | 'suggestedGrade';
export type AscentFormProblems = Partial<Record<AscentField, string>>;

export function emptyAscentForm(): AscentFormValue {
  return {
    source: 'new',
    climbId: null,
    climbDiscipline: null,
    name: '',
    discipline: 'boulder',
    grade: '',
    place: null,
    style: 'flash',
    attempts: 1,
    suggestedGrade: '',
    rating: null,
    notes: '',
  };
}

export function formFromAscent(ascent: AscentDto): AscentFormValue {
  return {
    ...emptyAscentForm(),
    source: 'existing',
    climbId: ascent.climb.id,
    climbDiscipline: ascent.climb.discipline,
    style: ascent.style,
    attempts: ascent.attempts,
    suggestedGrade: ascent.suggestedGrade?.label ?? '',
    rating: ascent.rating ?? null,
    notes: ascent.notes ?? '',
  };
}

/** The discipline whose grades apply: the new climb's, or the chosen climb's. */
export function disciplineOf(value: AscentFormValue): Discipline | null {
  return value.source === 'new' ? value.discipline : value.climbDiscipline;
}

/** One message per field that needs fixing; empty when the form can be saved. */
export function ascentFormProblems(value: AscentFormValue): AscentFormProblems {
  const problems: AscentFormProblems = {};

  if (value.source === 'existing' && !value.climbId) {
    problems.climb = TEXTS.ascent.chooseClimb;
  }
  if (value.source === 'new') {
    if (!value.name.trim()) problems.name = 'Enter a name.';
    const grade = validateGradeFor(value.grade, familyOf(value.discipline));
    if (!grade.ok) problems.grade = grade.message;
  }

  const discipline = disciplineOf(value);
  const rules = checkAscentRules(
    { style: value.style, attempts: value.attempts, suggestedGrade: optional(value.suggestedGrade) },
    discipline ? familyOf(discipline) : undefined,
  );
  for (const problem of rules.problems) problems[problem.field] ??= problem.message;

  return problems;
}

export function buildCreateRequest(value: AscentFormValue): AscentRequest {
  const suggestedGrade = optional(value.suggestedGrade);
  const notes = optional(value.notes);
  return {
    ...(value.source === 'new'
      ? {
          newClimb: {
            name: value.name.trim(),
            discipline: value.discipline,
            grade: value.grade.trim(),
            ...(value.place && { locationId: value.place.id }),
          },
        }
      : { climbId: value.climbId! }),
    style: value.style,
    attempts: value.attempts,
    ...(suggestedGrade !== undefined && { suggestedGrade }),
    ...(value.rating !== null && { rating: value.rating }),
    ...(notes !== undefined && { notes }),
  };
}

/** Every editable field; `null` clears an optional one on the server. */
export function buildUpdateRequest(value: AscentFormValue): UpdateAscentInput {
  return {
    style: value.style,
    attempts: value.attempts,
    suggestedGrade: optional(value.suggestedGrade) ?? null,
    rating: value.rating,
    notes: optional(value.notes) ?? null,
  };
}

/** Boulder problems sit on a boulder; routes on a wall. */
export function placeKindFor(discipline: Discipline): Extract<LocationType, 'boulder' | 'wall'> {
  return discipline === 'boulder' ? 'boulder' : 'wall';
}

/** "7C+ · V10": a valid grade in both scales of its family; empty otherwise. */
export function gradePreview(input: string, discipline: Discipline): string {
  const family = familyOf(discipline);
  const parsed = parseGrade(input, family);
  if (!parsed.ok) return '';
  return GRADE_SYSTEMS[family].map((system) => convertGrade(parsed.grade, system)).join(' · ');
}

function optional(text: string): string | undefined {
  const trimmed = text.trim();
  return trimmed ? trimmed : undefined;
}
