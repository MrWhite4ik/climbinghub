import { heatmapTotals, intensityLevel, type HeatmapDayDto, type IntensityLevel } from './heatmap.js';

/** An inclusive range of local dates, YYYY-MM-DD. */
export interface DateRange {
  from: string;
  to: string;
}

export interface HeatmapCell {
  date: string;
  /** False for the days that only fill up the first and last week. */
  inRange: boolean;
  level: IntensityLevel;
  /** The climbing on that day; missing when there was none. */
  day?: HeatmapDayDto;
}

/** A month name above the grid, at the week column where the month starts. */
export interface HeatmapMonthLabel {
  week: number;
  year: number;
  /** 1 = January. */
  month: number;
}

export interface HeatmapGrid {
  /** Columns of seven cells, Monday first. */
  weeks: HeatmapCell[][];
  months: HeatmapMonthLabel[];
}

/** A first month that starts mid-range needs this many weeks before the next label. */
const MIN_WEEKS_FOR_FIRST_LABEL = 3;

// Calendar dates are handled as UTC midnights, so no time zone can shift a day.
function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function toDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  return toDate(toTime(date) + days * 86_400_000);
}

/** 0 = Monday … 6 = Sunday. */
function weekdayFromMonday(date: string): number {
  return (new Date(toTime(date)).getUTCDay() + 6) % 7;
}

/** The last 12 months up to and including `today`. */
export function lastTwelveMonths(today: string): DateRange {
  const [year, month, dayOfMonth] = today.split('-').map(Number) as [number, number, number];
  const lastYear = new Date(Date.UTC(year - 1, month - 1, dayOfMonth));
  // 29 February has no twin last year: Date rolls it to 1 March, so step back to the 28th.
  if (lastYear.getUTCMonth() !== month - 1) lastYear.setUTCDate(0);
  return { from: addDays(toDate(lastYear.getTime()), 1), to: today };
}

export function calendarYear(year: number): DateRange {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

/**
 * The heatmap layout for a range: whole Monday-to-Sunday weeks covering it,
 * each cell with its level relative to the busiest day in the range.
 */
export function heatmapGrid(range: DateRange, days: readonly HeatmapDayDto[]): HeatmapGrid {
  const inRange = days.filter((day) => day.date >= range.from && day.date <= range.to);
  const byDate = new Map(inRange.map((day) => [day.date, day]));
  const { busiestDay } = heatmapTotals(inRange);

  const start = addDays(range.from, -weekdayFromMonday(range.from));
  const end = addDays(range.to, 6 - weekdayFromMonday(range.to));
  const weeks: HeatmapCell[][] = [];
  const months: HeatmapMonthLabel[] = [];

  for (let weekStart = start; weekStart <= end; weekStart = addDays(weekStart, 7)) {
    const week: HeatmapCell[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(weekStart, i);
      const within = date >= range.from && date <= range.to;
      const day = within ? byDate.get(date) : undefined;
      week.push({
        date,
        inRange: within,
        level: day ? intensityLevel(day.ascentCount, busiestDay) : 0,
        ...(day && { day }),
      });
      if (within && date.endsWith('-01')) {
        months.push({ week: weeks.length, year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) });
      }
    }
    weeks.push(week);
  }

  // The range may start mid-month: label that month too if it is not squeezed by the next label.
  if (!range.from.endsWith('-01')) {
    const next = months[0]?.week ?? weeks.length;
    if (next >= MIN_WEEKS_FOR_FIRST_LABEL) {
      months.unshift({ week: 0, year: Number(range.from.slice(0, 4)), month: Number(range.from.slice(5, 7)) });
    }
  }

  return { weeks, months };
}
