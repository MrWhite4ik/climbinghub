import { describe, expect, it } from 'vitest';
import {
  KILTER_COLUMNS,
  kilterImportSchema,
  parseKilterCsv,
  planKilterImport,
  type KilterEntry,
} from './kilter.js';

// A made-up logbook in BoardLib's format. Real exports never go into the repo.
const HEADER = KILTER_COLUMNS.join(',');
const csv = (...rows: string[]) => [HEADER, ...rows].join('\n');

const entry = (overrides: Partial<KilterEntry>): KilterEntry => ({
  angle: 40,
  climbName: 'Test Problem',
  loggedAt: '2026-05-01 19:00:00',
  displayedGrade: '6B+/V4',
  tries: 1,
  triesTotal: 1,
  sessionsCount: 1,
  isAscent: true,
  ...overrides,
});

describe('parseKilterCsv', () => {
  it('reads every column of a BoardLib logbook', () => {
    const result = parseKilterCsv(
      csv(
        'kilter,40,Pebble Pusher,2026-04-10 20:18:44,,6B/V4,,4,,1,4,False,False,',
        'kilter,50,Crimp Lord,2026-04-21 21:01:33,7A/V6,7A+/V7,,1,,1,1,False,True,felt soft',
      ),
    );

    expect(result.problems).toEqual([]);
    expect(result.entries).toEqual([
      {
        angle: 40,
        climbName: 'Pebble Pusher',
        loggedAt: '2026-04-10 20:18:44',
        displayedGrade: '6B/V4',
        tries: 4,
        triesTotal: 4,
        sessionsCount: 1,
        isAscent: false,
      },
      {
        angle: 50,
        climbName: 'Crimp Lord',
        loggedAt: '2026-04-21 21:01:33',
        loggedGrade: '7A/V6',
        displayedGrade: '7A+/V7',
        tries: 1,
        triesTotal: 1,
        sessionsCount: 1,
        isAscent: true,
        comment: 'felt soft',
      },
    ]);
  });

  it('handles quoted names with commas and quotes, Windows line ends and a trailing newline', () => {
    const result = parseKilterCsv(
      csv('kilter,40,"Hello, ""World""",2026-04-10 20:18:44,,6B/V4,,1,,1,1,False,True,"a, b"') + '\r\n',
    );

    expect(result.problems).toEqual([]);
    expect(result.entries[0]?.climbName).toBe('Hello, "World"');
    expect(result.entries[0]?.comment).toBe('a, b');
  });

  it('refuses a file that is not a Kilter logbook', () => {
    expect(parseKilterCsv('name,grade\nfoo,6A').problems).toEqual([
      { line: 1, message: 'This is not a Kilter Board logbook from BoardLib (missing columns: board, angle, climb_name, date, logged_grade, displayed_grade, tries, sessions_count, tries_total, is_repeat, is_ascent, comment).' },
    ]);
    expect(parseKilterCsv('').problems).toHaveLength(1);
  });

  it('reports broken rows by line and keeps the good ones', () => {
    const result = parseKilterCsv(
      csv(
        'kilter,forty,A,2026-04-10 20:18:44,,6B/V4,,1,,1,1,False,True,',
        'tension,40,B,2026-04-10 20:18:44,,6B/V4,,1,,1,1,False,True,',
        'kilter,40,C,yesterday,,6B/V4,,1,,1,1,False,True,',
        'kilter,40,D,2026-04-10 20:18:44,,6B/V4,,1,,1,1,False,True,',
      ),
    );

    expect(result.entries.map((e) => e.climbName)).toEqual(['D']);
    expect(result.problems.map((p) => p.line)).toEqual([2, 3, 4]);
  });
});

describe('planKilterImport', () => {
  it('groups entries into one day per date, oldest first', () => {
    const plan = planKilterImport([
      entry({ climbName: 'B', loggedAt: '2026-05-02 18:00:00' }),
      entry({ climbName: 'A', loggedAt: '2026-05-01 19:00:00' }),
      entry({ climbName: 'C', loggedAt: '2026-05-02 18:30:00' }),
    ]);

    expect(plan.days.map((d) => [d.date, d.ascents.map((a) => a.climbName)])).toEqual([
      ['2026-05-01', ['A']],
      ['2026-05-02', ['B', 'C']],
    ]);
  });

  it('keeps the Font part of a Font/V grade, and the logged grade as the climber’s vote', () => {
    const [ascent] = planKilterImport([entry({ displayedGrade: '6B+/V4', loggedGrade: '6C/V5' })]).days[0]!.ascents;

    expect(ascent).toMatchObject({ grade: '6B+', suggestedGrade: '6C', angle: 40 });
  });

  it('works out the style from the tries', () => {
    const plan = planKilterImport([
      entry({ climbName: 'Flash', triesTotal: 1 }),
      entry({ climbName: 'Hard', tries: 5, triesTotal: 5 }),
      entry({ climbName: 'Project', isAscent: false, tries: 2, triesTotal: 2, loggedAt: '2026-04-01 19:00:00' }),
      // Sent on a later day after failing earlier: BoardLib marks it a repeat, but it is a redpoint.
      entry({ climbName: 'Project', tries: 1, triesTotal: 3, sessionsCount: 2, loggedAt: '2026-05-03 19:00:00' }),
      entry({ climbName: 'Flash', loggedAt: '2026-05-04 19:00:00' }),
    ]);
    const styles = plan.days.flatMap((d) => d.ascents.map((a) => `${a.climbName}:${a.style}:${a.attempts}`));

    expect(styles).toEqual([
      'Project:attempt:2',
      'Flash:flash:1',
      'Hard:redpoint:5',
      'Project:redpoint:1',
      'Flash:repeat:1',
    ]);
  });

  it('treats the same problem at another angle as another climb', () => {
    const plan = planKilterImport([
      entry({ angle: 40, loggedAt: '2026-05-01 19:00:00' }),
      entry({ angle: 50, loggedAt: '2026-05-01 19:10:00' }),
    ]);

    expect(plan.days[0]!.ascents.map((a) => a.style)).toEqual(['flash', 'flash']);
  });

  it('counts two sends of a climb within 2 minutes as one', () => {
    const plan = planKilterImport([
      entry({ loggedAt: '2026-04-29 19:29:01' }),
      entry({ loggedAt: '2026-04-29 19:29:32' }),
      entry({ loggedAt: '2026-04-29 19:45:00' }),
    ]);

    expect(plan.days[0]!.ascents.map((a) => a.style)).toEqual(['flash', 'repeat']);
    expect(plan.doubleTaps).toBe(1);
  });

  it('gives every ascent a stable import key', () => {
    const first = planKilterImport([entry({ climbName: '  Big   Wave ' })]);
    const again = planKilterImport([entry({ climbName: 'big wave' })]);

    expect(first.days[0]!.ascents[0]!.importKey).toBe('kilter|40|big wave|2026-05-01 19:00:00');
    expect(again.days[0]!.ascents[0]!.importKey).toBe(first.days[0]!.ascents[0]!.importKey);
  });

  it('skips entries with a grade it cannot read and says why', () => {
    const plan = planKilterImport([entry({ climbName: 'Odd', displayedGrade: 'project' }), entry({})]);

    expect(plan.days[0]!.ascents.map((a) => a.climbName)).toEqual(['Test Problem']);
    expect(plan.problems).toEqual(['Odd (2026-05-01): unknown grade “project”.']);
  });

  it('only keeps a vote on a send', () => {
    const [ascent] = planKilterImport([entry({ isAscent: false, loggedGrade: '6C/V5' })]).days[0]!.ascents;

    expect(ascent!.suggestedGrade).toBeUndefined();
  });

  it('sums up what will be imported', () => {
    const plan = planKilterImport([
      entry({ climbName: 'A', loggedAt: '2026-05-01 19:00:00' }),
      entry({ climbName: 'B', isAscent: false, tries: 3, triesTotal: 3, loggedAt: '2026-05-08 19:00:00' }),
    ]);

    expect(plan.summary).toEqual({
      days: 2,
      ascents: 2,
      sends: 1,
      flashes: 1,
      from: '2026-05-01',
      to: '2026-05-08',
    });
  });
});

describe('kilterImportSchema', () => {
  it('accepts parsed entries with a time zone', () => {
    expect(kilterImportSchema.safeParse({ timeZone: 'Europe/Paris', entries: [entry({})] }).success).toBe(true);
  });

  it('rejects bad entries, an unknown time zone and an empty or huge file', () => {
    expect(kilterImportSchema.safeParse({ timeZone: 'Mars/Base', entries: [entry({})] }).success).toBe(false);
    expect(kilterImportSchema.safeParse({ timeZone: 'UTC', entries: [] }).success).toBe(false);
    expect(kilterImportSchema.safeParse({ timeZone: 'UTC', entries: [entry({ angle: -5 })] }).success).toBe(false);
    expect(
      kilterImportSchema.safeParse({ timeZone: 'UTC', entries: Array.from({ length: 5001 }, () => entry({})) }).success,
    ).toBe(false);
  });
});
