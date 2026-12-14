import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import type { SessionSummary } from '../logbook/summary.js';
import {
  aggregateDays,
  heatmapRangeSchema,
  heatmapTotals,
  intensityLevel,
  MAX_HEATMAP_DAYS,
  type HeatmapDayDto,
} from './heatmap.js';

const summary = (ascentCount: number, sendCount: number, hardestSend: SessionSummary['hardestSend'] = {}) => ({
  ascentCount,
  sendCount,
  hardestSend,
});

describe('aggregateDays', () => {
  it('turns each session into a day, oldest first', () => {
    expect(
      aggregateDays([
        { date: '2026-12-06', summary: summary(7, 6, { boulder: 150 }) },
        { date: '2026-11-29', summary: summary(3, 1, { route: 120 }) },
      ]),
    ).toEqual([
      { date: '2026-11-29', sessionCount: 1, ascentCount: 3, sendCount: 1, hardestSend: { route: 120 } },
      { date: '2026-12-06', sessionCount: 1, ascentCount: 7, sendCount: 6, hardestSend: { boulder: 150 } },
    ]);
  });

  it('merges every session of one day, keeping the hardest send per family', () => {
    expect(
      aggregateDays([
        { date: '2026-12-06', summary: summary(5, 4, { boulder: 130 }) },
        { date: '2026-12-06', summary: summary(4, 2, { boulder: 150, route: 110 }) },
        { date: '2026-12-06', summary: summary(1, 0) },
      ]),
    ).toEqual([
      { date: '2026-12-06', sessionCount: 3, ascentCount: 10, sendCount: 6, hardestSend: { boulder: 150, route: 110 } },
    ]);
  });

  it('leaves out days whose sessions have no climbs yet', () => {
    expect(
      aggregateDays([
        { date: '2026-12-06', summary: summary(0, 0) },
        { date: '2026-12-07', summary: summary(2, 0) },
      ]).map((day) => day.date),
    ).toEqual(['2026-12-07']);
  });

  it('returns nothing for no sessions', () => {
    expect(aggregateDays([])).toEqual([]);
  });
});

describe('heatmapTotals', () => {
  const day = (date: string, ascentCount: number, sendCount: number): HeatmapDayDto => ({
    date,
    sessionCount: 1,
    ascentCount,
    sendCount,
    hardestSend: {},
  });

  it('counts climbing days, climbs and sends, and finds the busiest day', () => {
    expect(heatmapTotals([day('2026-12-01', 4, 3), day('2026-12-03', 9, 5), day('2026-12-06', 2, 2)])).toEqual({
      climbingDays: 3,
      ascentCount: 15,
      sendCount: 10,
      busiestDay: 9,
    });
  });

  it('is all zeros for no days', () => {
    expect(heatmapTotals([])).toEqual({ climbingDays: 0, ascentCount: 0, sendCount: 0, busiestDay: 0 });
  });
});

describe('intensityLevel', () => {
  it('is 0 for a day without climbs', () => {
    expect(intensityLevel(0, 20)).toBe(0);
    expect(intensityLevel(0, 0)).toBe(0);
  });

  it('splits the busiest day into four equal steps', () => {
    expect([1, 5, 6, 10, 11, 15, 16, 20].map((count) => intensityLevel(count, 20))).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('gives the busiest day the top level, however few climbs it has', () => {
    expect(intensityLevel(3, 3)).toBe(4);
    expect(intensityLevel(1, 1)).toBe(4);
  });

  it('never shows a climbing day as empty', () => {
    expect(intensityLevel(1, 500)).toBe(1);
  });

  it('caps a day busier than the stated busiest day', () => {
    expect(intensityLevel(30, 20)).toBe(4);
  });
});

describe('heatmapRangeSchema', () => {
  function problems(schema: z.ZodType, input: unknown): string[] {
    const result = schema.safeParse(input);
    return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  }

  it('accepts a calendar year and the last 53 weeks', () => {
    expect(heatmapRangeSchema.parse({ from: '2024-01-01', to: '2024-12-31' })).toEqual({
      from: '2024-01-01',
      to: '2024-12-31',
    });
    expect(problems(heatmapRangeSchema, { from: '2025-12-07', to: '2026-12-12' })).toEqual([]);
  });

  it('needs both dates', () => {
    expect(problems(heatmapRangeSchema, { from: '2026-01-01' })).toEqual([expect.stringMatching(/^to: /)]);
    expect(problems(heatmapRangeSchema, {})).toHaveLength(2);
  });

  it('rejects an end before the start', () => {
    expect(problems(heatmapRangeSchema, { from: '2026-12-06', to: '2026-12-01' })).toEqual([
      'to: The end date is before the start date.',
    ]);
  });

  it(`allows at most ${MAX_HEATMAP_DAYS} days`, () => {
    expect(MAX_HEATMAP_DAYS).toBe(371);
    expect(problems(heatmapRangeSchema, { from: '2026-01-01', to: '2027-01-06' })).toEqual([]);
    expect(problems(heatmapRangeSchema, { from: '2026-01-01', to: '2027-01-07' })).toEqual([
      'to: A heatmap covers at most 371 days.',
    ]);
  });
});
