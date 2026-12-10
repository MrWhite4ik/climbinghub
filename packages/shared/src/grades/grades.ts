import { FONT, FRENCH, V_SCALE, YDS } from './tables.js';

/** Boulders and routes are graded on separate scales and never compared. */
export type GradeFamily = 'boulder' | 'route';

/** `font` (6C+), `v` (V5), `french` (6c+), `yds` (5.11c). */
export type GradeSystem = 'font' | 'v' | 'french' | 'yds';

export const GRADE_SYSTEMS: Readonly<Record<GradeFamily, readonly GradeSystem[]>> = {
  boulder: ['font', 'v'],
  route: ['french', 'yds'],
};

export const SYSTEM_FAMILY: Readonly<Record<GradeSystem, GradeFamily>> = {
  font: 'boulder',
  v: 'boulder',
  french: 'route',
  yds: 'route',
};

export interface ParsedGrade {
  system: GradeSystem;
  /** Canonical spelling, e.g. "7C+", "V4/5", "5.11a/b". */
  label: string;
  /** The single grades it is made of: one, or two for a slash grade. */
  parts: string[];
  /** Internal difficulty number; see tables.ts. */
  difficulty: number;
}

/** Why a grade could not be read. The app turns these into messages. */
export type GradeError = 'empty' | 'unknown' | 'not-adjacent' | 'mixed-systems';

export type ParseResult = { ok: true; grade: ParsedGrade } | { ok: false; reason: GradeError };

interface Grade {
  label: string;
  difficulty: number;
  index: number;
}

interface System {
  grades: Grade[];
  byLabel: Map<string, Grade>;
  /** Grades grouped by difficulty, easiest first (YDS 5.11a/b share one). */
  groups: { difficulty: number; grades: Grade[] }[];
}

const SYSTEMS: Record<GradeSystem, System> = {
  font: buildSystem(FONT),
  v: buildSystem(V_SCALE),
  french: buildSystem(FRENCH),
  yds: buildSystem(YDS),
};

function buildSystem(table: readonly (readonly [string, number])[]): System {
  const grades = table.map(([label, difficulty], index) => ({ label, difficulty, index }));
  const groups: System['groups'] = [];
  for (const grade of grades) {
    const last = groups.at(-1);
    if (last && last.difficulty === grade.difficulty) last.grades.push(grade);
    else groups.push({ difficulty: grade.difficulty, grades: [grade] });
  }
  return { grades, byLabel: new Map(grades.map((g) => [g.label, g])), groups };
}

/** Every grade of a scale, easiest first: for pickers and lists. */
export function gradeLabels(system: GradeSystem): string[] {
  return SYSTEMS[system].grades.map((g) => g.label);
}

/**
 * Reads a grade as a climber would type it. Case and spaces don't matter,
 * so "7c+" for a boulder means Font 7C+ and "7C" for a route means French 7c.
 * Slash grades must be two neighbouring grades: "6C/6C+", "V4/5", "5.11a/b".
 */
export function parseGrade(input: string, family: GradeFamily): ParseResult {
  const text = input.replace(/\s+/g, '');
  if (!text) return { ok: false, reason: 'empty' };

  const tokens = text.split('/');
  if (tokens.length > 2) return { ok: false, reason: 'unknown' };

  const first = readSingle(tokens[0] ?? '', family);
  if (!first) return { ok: false, reason: 'unknown' };
  if (tokens.length === 1) {
    return {
      ok: true,
      grade: { system: first.system, label: first.grade.label, parts: [first.grade.label], difficulty: first.grade.difficulty },
    };
  }

  const second = readSingle(expandShorthand(tokens[1] ?? '', first), family);
  if (!second) return { ok: false, reason: 'unknown' };
  if (second.system !== first.system) return { ok: false, reason: 'mixed-systems' };
  if (second.grade.index !== first.grade.index + 1) return { ok: false, reason: 'not-adjacent' };

  return {
    ok: true,
    grade: {
      system: first.system,
      label: slashLabel(first.system, first.grade.label, second.grade.label),
      parts: [first.grade.label, second.grade.label],
      difficulty: (first.grade.difficulty + second.grade.difficulty) / 2,
    },
  };
}

/** Shows a grade in another scale of the same family, e.g. 7C → "V9", V8 → "7B/7B+". */
export function convertGrade(grade: ParsedGrade, to: GradeSystem): string {
  const from = SYSTEM_FAMILY[grade.system];
  if (from !== SYSTEM_FAMILY[to]) {
    throw new Error(`Cannot show ${from} grade ${grade.label} on the ${SYSTEM_FAMILY[to]} scale "${to}"`);
  }
  return formatDifficulty(grade.difficulty, to);
}

/**
 * Turns a difficulty number into a grade label: the nearest grade, or both
 * neighbours as a slash grade when it lies exactly halfway between them.
 */
export function formatDifficulty(difficulty: number, system: GradeSystem): string {
  const { groups } = SYSTEMS[system];
  const lowest = groups[0]!;
  const highest = groups.at(-1)!;
  if (difficulty <= lowest.difficulty) return groupLabel(system, lowest.grades);
  if (difficulty >= highest.difficulty) return groupLabel(system, highest.grades);

  const upperIndex = groups.findIndex((g) => g.difficulty >= difficulty);
  const upper = groups[upperIndex]!;
  if (upper.difficulty === difficulty) return groupLabel(system, upper.grades);

  const lower = groups[upperIndex - 1]!;
  const toLower = difficulty - lower.difficulty;
  const toUpper = upper.difficulty - difficulty;
  if (toLower < toUpper) return groupLabel(system, lower.grades);
  if (toUpper < toLower) return groupLabel(system, upper.grades);
  return slashLabel(system, lower.grades.at(-1)!.label, upper.grades[0]!.label);
}

/** For sorting: easiest first. Only compare grades of the same family. */
export function compareGrades(a: ParsedGrade, b: ParsedGrade): number {
  return a.difficulty - b.difficulty;
}

function groupLabel(system: GradeSystem, grades: Grade[]): string {
  const first = grades[0]!;
  const last = grades.at(-1)!;
  return first === last ? first.label : slashLabel(system, first.label, last.label);
}

/** "V4/5", "5.11a/b" and "5.10d/5.11a", "6C/6C+". */
function slashLabel(system: GradeSystem, lower: string, upper: string): string {
  if (system === 'v') return `${lower}/${upper.slice(1)}`;
  if (system === 'yds' && /[a-d]$/.test(lower) && lower.slice(0, -1) === upper.slice(0, -1)) {
    return `${lower}/${upper.slice(-1)}`;
  }
  return `${lower}/${upper}`;
}

/** Fills in the short second half of a slash grade: "V4/5" → "V5", "5.11a/b" → "5.11b". */
function expandShorthand(token: string, first: { system: GradeSystem; grade: Grade }): string {
  if (first.system === 'v' && /^\d{1,2}$/.test(token)) return `V${token}`;
  if (first.system === 'yds' && /^[a-d]$/i.test(token)) return first.grade.label.slice(0, -1) + token;
  return token;
}

function readSingle(token: string, family: GradeFamily): { system: GradeSystem; grade: Grade } | undefined {
  const candidates: [GradeSystem, string | undefined][] =
    family === 'boulder'
      ? [
          ['v', normaliseV(token)],
          ['font', normaliseFont(token)],
        ]
      : [
          ['yds', normaliseYds(token)],
          ['french', normaliseFrench(token)],
        ];
  for (const [system, label] of candidates) {
    const grade = label === undefined ? undefined : SYSTEMS[system].byLabel.get(label);
    if (grade) return { system, grade };
  }
  return undefined;
}

function normaliseV(token: string): string | undefined {
  const match = /^v(b|\d{1,2})$/i.exec(token);
  if (!match) return undefined;
  const value = match[1]!;
  return value.toLowerCase() === 'b' ? 'VB' : `V${Number(value)}`;
}

function normaliseFont(token: string): string | undefined {
  const match = /^(\d)([abc])?(\+)?$/i.exec(token);
  return match ? `${match[1]}${(match[2] ?? '').toUpperCase()}${match[3] ?? ''}` : undefined;
}

function normaliseFrench(token: string): string | undefined {
  const match = /^(\d)([abc])(\+)?$/i.exec(token);
  return match ? `${match[1]}${match[2]!.toLowerCase()}${match[3] ?? ''}` : undefined;
}

function normaliseYds(token: string): string | undefined {
  const match = /^5\.(\d{1,2})([a-d])?$/i.exec(token);
  return match ? `5.${Number(match[1])}${(match[2] ?? '').toLowerCase()}` : undefined;
}
