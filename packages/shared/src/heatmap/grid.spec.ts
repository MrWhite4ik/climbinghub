import { describe, expect, it } from 'vitest';
import { calendarYear, heatmapGrid, lastTwelveMonths } from './grid.js';
import type { HeatmapDayDto } from './heatmap.js';

const day = (date: string, ascentCount: number): HeatmapDayDto => ({
  date,
  sessionCount: 1,
  ascentCount,
  sendCount: ascentCount,
  hardestSend: {},
});

describe('lastTwelveMonths', () => {
  it('ends today and starts the day after the same date last year', () => {
    expect(lastTwelveMonths('2026-12-14')).toEqual({ from: '2025-12-15', to: '2026-12-14' });
  });

  it('handles 29 February', () => {
    expect(lastTwelveMonths('2024-02-29')).toEqual({ from: '2023-03-01', to: '2024-02-29' });
  });
});

describe('calendarYear', () => {
  it('covers 1 January to 31 December', () => {
    expect(calendarYear(2026)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
});

describe('heatmapGrid', () => {
  it('lays a year out in Monday-to-Sunday weeks', () => {
    // 1 Jan 2026 is a Thursday and 31 Dec 2026 a Thursday.
    const grid = heatmapGrid(calendarYear(2026), []);

    expect(grid.weeks).toHaveLength(53);
    expect(grid.weeks.every((week) => week.length === 7)).toBe(true);
    expect(grid.weeks[0]?.map((cell) => cell.date)).toEqual([
      '2025-12-29',
      '2025-12-30',
      '2025-12-31',
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
    ]);
    expect(grid.weeks.at(-1)?.at(-1)?.date).toBe('2027-01-03');
  });

  it('marks the days outside the range', () => {
    const grid = heatmapGrid(calendarYear(2026), []);

    expect(grid.weeks[0]?.map((cell) => cell.inRange)).toEqual([false, false, false, true, true, true, true]);
    expect(grid.weeks.at(-1)?.map((cell) => cell.inRange)).toEqual([true, true, true, true, false, false, false]);
  });

  it('puts each climbing day in its cell with a level relative to the busiest day', () => {
    const grid = heatmapGrid({ from: '2026-12-07', to: '2026-12-13' }, [day('2026-12-08', 2), day('2026-12-12', 8)]);

    expect(grid.weeks).toHaveLength(1);
    const cells = grid.weeks[0]!;
    expect(cells.map((cell) => cell.level)).toEqual([0, 1, 0, 0, 0, 4, 0]);
    expect(cells[5]?.day).toEqual(day('2026-12-12', 8));
    expect(cells[0]?.day).toBeUndefined();
  });

  it('ignores days outside the range', () => {
    const grid = heatmapGrid({ from: '2026-12-07', to: '2026-12-13' }, [day('2026-12-01', 50), day('2026-12-09', 3)]);

    expect(grid.weeks[0]?.map((cell) => cell.level)).toEqual([0, 0, 4, 0, 0, 0, 0]);
  });

  it('labels the week where each month starts', () => {
    const grid = heatmapGrid(calendarYear(2026), []);

    expect(grid.months.map((label) => label.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(grid.months[0]).toEqual({ week: 0, year: 2026, month: 1 });
    // 1 Feb 2026 is a Sunday: the week of Monday 26 January.
    expect(grid.months[1]).toEqual({ week: 4, year: 2026, month: 2 });
  });

  it('labels a first month that starts mid-month only when it has room', () => {
    const late = heatmapGrid({ from: '2025-12-15', to: '2026-12-14' }, []);
    expect(late.months[0]).toEqual({ week: 2, year: 2026, month: 1 });

    const early = heatmapGrid({ from: '2025-12-01', to: '2026-02-28' }, []);
    expect(early.months.map((label) => label.month)).toEqual([12, 1, 2]);
  });

  it('handles a range of one day', () => {
    const grid = heatmapGrid({ from: '2026-12-14', to: '2026-12-14' }, [day('2026-12-14', 1)]);

    expect(grid.weeks).toHaveLength(1);
    expect(grid.weeks[0]?.filter((cell) => cell.inRange).map((cell) => cell.level)).toEqual([4]);
  });
});
