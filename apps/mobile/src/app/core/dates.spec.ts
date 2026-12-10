import { formatDuration, formatSessionDate, todayIn } from './dates';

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
