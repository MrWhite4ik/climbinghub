import { z } from 'zod';
import type { GradeFamily } from '../grades/grades.js';
import { localDateSchema } from '../logbook/schemas.js';
import type { SessionSummary } from '../logbook/summary.js';

/** 53 weeks: enough for the last 52 weeks plus the current one, or any calendar year. */
export const MAX_HEATMAP_DAYS = 53 * 7;

/** One climbing day on the heatmap: every session of that local date together. */
export interface HeatmapDayDto {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  sessionCount: number;
  ascentCount: number;
  sendCount: number;
  /** Difficulty of the hardest send per family; missing when nothing was sent. */
  hardestSend: Partial<Record<GradeFamily, number>>;
}

export interface HeatmapTotals {
  /** Days with at least one climb logged. */
  climbingDays: number;
  ascentCount: number;
  sendCount: number;
  /** Most climbs on one day: the top of the intensity scale. */
  busiestDay: number;
}

/** What `GET /api/heatmap` returns: only days with climbs; the app fills in the rest. */
export interface HeatmapDto {
  from: string;
  to: string;
  days: HeatmapDayDto[];
  totals: HeatmapTotals;
}

export interface SessionForHeatmap {
  date: string;
  summary: SessionSummary;
}

/** Days with at least one climb, oldest first. Sessions on the same date are merged. */
export function aggregateDays(sessions: readonly SessionForHeatmap[]): HeatmapDayDto[] {
  const days = new Map<string, HeatmapDayDto>();
  for (const { date, summary } of sessions) {
    const day = days.get(date) ?? { date, sessionCount: 0, ascentCount: 0, sendCount: 0, hardestSend: {} };
    day.sessionCount += 1;
    day.ascentCount += summary.ascentCount;
    day.sendCount += summary.sendCount;
    for (const family of ['boulder', 'route'] as const) {
      const difficulty = summary.hardestSend[family];
      const best = day.hardestSend[family];
      if (difficulty !== undefined && (best === undefined || difficulty > best)) day.hardestSend[family] = difficulty;
    }
    days.set(date, day);
  }
  return [...days.values()].filter((day) => day.ascentCount > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function heatmapTotals(days: readonly HeatmapDayDto[]): HeatmapTotals {
  const totals: HeatmapTotals = { climbingDays: 0, ascentCount: 0, sendCount: 0, busiestDay: 0 };
  for (const day of days) {
    if (day.ascentCount === 0) continue;
    totals.climbingDays += 1;
    totals.ascentCount += day.ascentCount;
    totals.sendCount += day.sendCount;
    totals.busiestDay = Math.max(totals.busiestDay, day.ascentCount);
  }
  return totals;
}

export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

/**
 * Shade of a day, relative to the busiest day shown: 0 = no climbs, then four
 * equal steps up to the busiest day. Any day with a climb is at least 1.
 */
export function intensityLevel(ascentCount: number, busiestDay: number): IntensityLevel {
  if (ascentCount <= 0 || busiestDay <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((4 * ascentCount) / busiestDay))) as IntensityLevel;
}

/** Days from `from` to `to`, both included. */
function daysInRange(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

/** Query for the heatmap: an inclusive range of local dates, at most `MAX_HEATMAP_DAYS` long. */
export const heatmapRangeSchema = z
  .object({ from: localDateSchema, to: localDateSchema })
  .superRefine((range, ctx) => {
    if (range.to < range.from) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'The end date is before the start date.' });
    } else if (daysInRange(range.from, range.to) > MAX_HEATMAP_DAYS) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: `A heatmap covers at most ${MAX_HEATMAP_DAYS} days.` });
    }
  });
export type HeatmapRangeInput = z.infer<typeof heatmapRangeSchema>;
