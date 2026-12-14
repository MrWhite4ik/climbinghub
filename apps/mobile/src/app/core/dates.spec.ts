import {
  dateParts,
  formatDuration,
  formatLongDate,
  formatMonthYear,
  formatSessionDate,
  formatShortMonth,
  shortWeekdays,
  todayIn,
} from './dates';

describe('todayIn', () => {
  it('gives the local calendar date in a time zone', () => {
    const lateEveningInLondon = new Date('2026-12-06T23:30:00Z');
    expect(todayIn('Europe/London', lateEveningInLondon)).toBe('2026-12-06');
    expect(todayIn('Asia/Tbilisi', lateEveningInLondon)).toBe('2026-12-07'); // already tomorrow there
  });
});

describe('formatSessionDate', () => {
  it('shows the weekday and date without shifting the day', () => {
    expect(formatSessionDate('2026-12-06')).toBe('Sun 6 Dec 2026');
    expect(formatSessionDate('2026-01-01')).toBe('Thu 1 Jan 2026');
  });
});

describe('formatDuration', () => {
  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [240, '4 h'],
  ])('%i minutes is %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

describe('formatLongDate', () => {
  it('spells out the date for screen readers', () => {
    expect(formatLongDate('2026-12-06')).toBe('Sunday 6 December 2026');
  });
});

describe('formatShortMonth and shortWeekdays', () => {
  it('gives short names, weeks starting on Monday', () => {
    expect(formatShortMonth(1)).toBe('Jan');
    expect(formatShortMonth(12)).toBe('Dec');
    expect(shortWeekdays()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  });
});

describe('dateParts and formatMonthYear', () => {
  it('splits a date for compact layouts and names its month', () => {
    expect(dateParts('2026-12-06')).toEqual({ weekday: 'Sun', day: '6', month: 'Dec' });
    expect(formatMonthYear('2026-12-06')).toBe('December 2026');
  });
});
