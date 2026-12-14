import { z } from 'zod';
import { validateGradeFor } from '../logbook/schemas.js';
import { createSessionSchema } from '../logbook/schemas.js';
import type { AscentStyle } from '../logbook/model.js';

/**
 * Kilter Board logbooks as BoardLib exports them (`boardlib logbook kilter`).
 * The app parses the file, the API plans the import again from the parsed
 * entries, so both follow the same rules. See docs/SPEC.md §6.1.
 */

/** BoardLib's columns, in its order. */
export const KILTER_COLUMNS = [
  'board',
  'angle',
  'climb_name',
  'date',
  'logged_grade',
  'displayed_grade',
  'is_benchmark',
  'tries',
  'is_mirror',
  'sessions_count',
  'tries_total',
  'is_repeat',
  'is_ascent',
  'comment',
] as const;

/** Always empty for the new Kilter app, so a file may leave them out. */
const OPTIONAL_COLUMNS = new Set(['is_benchmark', 'is_mirror']);

export const MAX_KILTER_ENTRIES = 5000;

/** Two sends of the same climb this close together are one send tapped twice. */
const DOUBLE_TAP_MS = 2 * 60 * 1000;

const count = z.number().int().min(1).max(1000);

/** One row of the logbook, typed. */
export const kilterEntrySchema = z.object({
  angle: z.number().int().min(0).max(90),
  climbName: z.string().trim().min(1, 'The climb has no name.').max(120),
  /** Local time of the computer that ran the export: YYYY-MM-DD HH:MM:SS. */
  loggedAt: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, 'The date is not YYYY-MM-DD HH:MM:SS.'),
  /** The climber's own grade for it, e.g. "6C/V5". */
  loggedGrade: z.string().trim().min(1).max(20).optional(),
  /** Kilter's grade for the climb at that angle, e.g. "6B+/V4". */
  displayedGrade: z.string().trim().min(1, 'The climb has no grade.').max(20),
  tries: count,
  triesTotal: count,
  sessionsCount: count,
  isAscent: z.boolean(),
  comment: z.string().trim().min(1).max(2000).optional(),
});
export type KilterEntry = z.infer<typeof kilterEntrySchema>;

/** What the app sends to `POST /api/imports/kilter`. */
export const kilterImportSchema = z.object({
  timeZone: createSessionSchema.shape.timeZone,
  entries: z
    .array(kilterEntrySchema)
    .min(1, 'The logbook is empty.')
    .max(MAX_KILTER_ENTRIES, `A logbook can have at most ${MAX_KILTER_ENTRIES} entries.`),
});
export type KilterImportInput = z.infer<typeof kilterImportSchema>;

export interface KilterImportResult {
  /** Ascents created now. */
  added: number;
  /** Ascents that were imported before (same import key). */
  alreadyImported: number;
  doubleTaps: number;
  /** Days that got at least one new ascent. */
  days: number;
  problems: string[];
}

export interface CsvProblem {
  /** 1 = the header line. */
  line: number;
  message: string;
}

export function parseKilterCsv(text: string): { entries: KilterEntry[]; problems: CsvProblem[] } {
  const records = readCsv(text);
  const header = records[0];
  if (!header || (header.cells.length === 1 && header.cells[0] === '')) {
    return { entries: [], problems: [{ line: 1, message: 'The file is empty.' }] };
  }
  const columns = header.cells.map((cell) => cell.trim().toLowerCase());
  const missing = KILTER_COLUMNS.filter((c) => !OPTIONAL_COLUMNS.has(c) && !columns.includes(c));
  if (missing.length > 0) {
    return {
      entries: [],
      problems: [
        {
          line: 1,
          message: `This is not a Kilter Board logbook from BoardLib (missing columns: ${missing.join(', ')}).`,
        },
      ],
    };
  }

  const entries: KilterEntry[] = [];
  const problems: CsvProblem[] = [];
  for (const { line, cells } of records.slice(1)) {
    if (cells.every((cell) => cell.trim() === '')) continue;
    const cell = (name: (typeof KILTER_COLUMNS)[number]) => (cells[columns.indexOf(name)] ?? '').trim();
    if (cell('board').toLowerCase() !== 'kilter') {
      problems.push({ line, message: `Only Kilter Board rows can be imported (found “${cell('board')}”).` });
      continue;
    }
    const result = kilterEntrySchema.safeParse({
      angle: toNumber(cell('angle')),
      climbName: cell('climb_name'),
      loggedAt: cell('date'),
      loggedGrade: cell('logged_grade') || undefined,
      displayedGrade: cell('displayed_grade'),
      tries: toNumber(cell('tries')),
      triesTotal: toNumber(cell('tries_total')),
      sessionsCount: toNumber(cell('sessions_count')),
      isAscent: cell('is_ascent').toLowerCase() === 'true',
      comment: cell('comment') || undefined,
    });
    if (result.success) {
      entries.push(dropUndefined(result.data));
    } else {
      const issue = result.error.issues[0]!;
      problems.push({ line, message: `${issue.path.join('.') || 'row'}: ${issue.message}` });
    }
  }
  return { entries, problems };
}

/** One ascent to create, with its climb. */
export interface PlannedAscent {
  /** Unique per climber and log entry: importing the same entry again finds it. */
  importKey: string;
  climbName: string;
  angle: number;
  /** Canonical boulder grade, e.g. "6B+". */
  grade: string;
  suggestedGrade?: string;
  style: AscentStyle;
  attempts: number;
  notes?: string;
  loggedAt: string;
}

export interface PlannedDay {
  /** Local date, YYYY-MM-DD. */
  date: string;
  ascents: PlannedAscent[];
}

export interface KilterImportPlan {
  days: PlannedDay[];
  doubleTaps: number;
  /** Entries that were left out, with the reason. */
  problems: string[];
  summary: { days: number; ascents: number; sends: number; flashes: number; from?: string; to?: string };
}

/**
 * Turns logbook entries into days of ascents. Style comes from the tries,
 * not from BoardLib's `is_repeat` (which marks a first send after failed
 * tries as a repeat): a send with one try in total is a flash, the first send
 * after more tries a redpoint, any later send a repeat.
 */
export function planKilterImport(entries: readonly KilterEntry[]): KilterImportPlan {
  const ordered = [...entries].sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : a.loggedAt > b.loggedAt ? 1 : 0));
  const seen = new Map<string, { sent: boolean; lastSendAt?: number }>();
  const days = new Map<string, PlannedAscent[]>();
  const problems: string[] = [];
  let doubleTaps = 0;

  for (const entry of ordered) {
    const name = entry.climbName.trim().replace(/\s+/g, ' ');
    const date = entry.loggedAt.slice(0, 10);
    const grade = validateGradeFor(fontPart(entry.displayedGrade), 'boulder');
    if (!grade.ok) {
      problems.push(`${name} (${date}): unknown grade “${entry.displayedGrade}”.`);
      continue;
    }

    const climbKey = `${entry.angle}|${name.toLowerCase()}`;
    const state = seen.get(climbKey) ?? { sent: false };
    const time = Date.parse(entry.loggedAt.replace(' ', 'T') + 'Z');
    if (entry.isAscent && state.lastSendAt !== undefined && time - state.lastSendAt <= DOUBLE_TAP_MS) {
      doubleTaps += 1;
      continue;
    }

    let style: AscentStyle;
    if (!entry.isAscent) style = 'attempt';
    else if (state.sent) style = 'repeat';
    else if (!seen.has(climbKey) && entry.triesTotal === 1) style = 'flash';
    else style = 'redpoint';

    const suggested =
      entry.isAscent && entry.loggedGrade ? validateGradeFor(fontPart(entry.loggedGrade), 'boulder') : undefined;
    const ascent: PlannedAscent = {
      importKey: `kilter|${entry.angle}|${name.toLowerCase()}|${entry.loggedAt}`,
      climbName: name,
      angle: entry.angle,
      grade: grade.label,
      ...(suggested?.ok && { suggestedGrade: suggested.label }),
      style,
      attempts: style === 'flash' ? 1 : entry.tries,
      ...(entry.comment && { notes: entry.comment }),
      loggedAt: entry.loggedAt,
    };
    days.set(date, [...(days.get(date) ?? []), ascent]);
    seen.set(climbKey, entry.isAscent ? { sent: true, lastSendAt: time } : state);
  }

  const plannedDays = [...days.entries()].map(([date, ascents]) => ({ date, ascents }));
  const all = plannedDays.flatMap((day) => day.ascents);
  return {
    days: plannedDays,
    doubleTaps,
    problems,
    summary: {
      days: plannedDays.length,
      ascents: all.length,
      sends: all.filter((a) => a.style !== 'attempt').length,
      flashes: all.filter((a) => a.style === 'flash').length,
      ...(plannedDays.length > 0 && { from: plannedDays[0]!.date, to: plannedDays.at(-1)!.date }),
    },
  };
}

/** "6B+/V4" → "6B+": Kilter writes Font and V together. */
function fontPart(grade: string): string {
  return grade.split('/')[0]!.trim();
}

function toNumber(value: string): number {
  return value === '' ? Number.NaN : Number(value);
}

function dropUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/** A CSV record with the line it starts on. Handles quotes, "" escapes and CRLF. */
function readCsv(text: string): { line: number; cells: string[] }[] {
  const records: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let recordLine = 1;
  const input = text.replace(/^﻿/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!;
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else {
        if (char === '\n') line++;
        cell += char;
      }
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      cells.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++;
      cells.push(cell);
      records.push({ line: recordLine, cells });
      cells = [];
      cell = '';
      line++;
      recordLine = line;
    } else cell += char;
  }
  if (cell !== '' || cells.length > 0) {
    cells.push(cell);
    records.push({ line: recordLine, cells });
  }
  return records;
}
