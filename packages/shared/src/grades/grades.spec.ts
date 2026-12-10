import { describe, expect, it } from 'vitest';
import {
  compareGrades,
  convertGrade,
  formatDifficulty,
  gradeLabels,
  parseGrade,
  type GradeFamily,
  type GradeSystem,
  type ParsedGrade,
} from './grades.js';

function parsed(input: string, family: GradeFamily): ParsedGrade {
  const result = parseGrade(input, family);
  if (!result.ok) throw new Error(`expected "${input}" to parse, got ${result.reason}`);
  return result.grade;
}

describe('parseGrade: boulders', () => {
  it.each([
    ['7C+', 'font', '7C+'],
    ['7c+', 'font', '7C+'], // lowercase is accepted for boulders
    [' 6a ', 'font', '6A'],
    ['4+', 'font', '4+'],
    ['3', 'font', '3'],
    ['V9', 'v', 'V9'],
    ['v9', 'v', 'V9'],
    ['vb', 'v', 'VB'],
    ['V17', 'v', 'V17'],
  ] as const)('reads %j as %s %s', (input, system, label) => {
    expect(parsed(input, 'boulder')).toMatchObject({ system, label });
  });

  it('gives a single grade one part', () => {
    expect(parsed('7c', 'boulder').parts).toEqual(['7C']);
  });

  it('reads a slash grade between two neighbouring grades', () => {
    expect(parsed('6c/6c+', 'boulder')).toEqual({
      system: 'font',
      label: '6C/6C+',
      parts: ['6C', '6C+'],
      difficulty: 95,
    });
    expect(parsed('V4/5', 'boulder')).toEqual({ system: 'v', label: 'V4/5', parts: ['V4', 'V5'], difficulty: 85 });
    expect(parsed('V4/V5', 'boulder')).toMatchObject({ label: 'V4/5' });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['7D', 'unknown'],
    ['6', 'unknown'], // Font 6 and up needs a letter
    ['V18', 'unknown'],
    ['5.12a', 'unknown'], // a route grade is not a boulder grade
    ['6C/7A', 'not-adjacent'],
    ['6C+/6C', 'not-adjacent'],
    ['V4/6C', 'mixed-systems'],
  ] as const)('rejects %j (%s)', (input, reason) => {
    expect(parseGrade(input, 'boulder')).toEqual({ ok: false, reason });
  });
});

describe('parseGrade: routes', () => {
  it.each([
    ['7c', 'french', '7c'],
    ['7C', 'french', '7c'], // uppercase is accepted for routes
    ['6a+', 'french', '6a+'],
    ['4a', 'french', '4a'],
    ['9c', 'french', '9c'],
    ['5.12d', 'yds', '5.12d'],
    ['5.12D', 'yds', '5.12d'],
    ['5.9', 'yds', '5.9'],
    ['5.5', 'yds', '5.5'],
  ] as const)('reads %j as %s %s', (input, system, label) => {
    expect(parsed(input, 'route')).toMatchObject({ system, label });
  });

  it('reads YDS shorthand slash grades', () => {
    expect(parsed('5.11a/b', 'route')).toEqual({
      system: 'yds',
      label: '5.11a/b',
      parts: ['5.11a', '5.11b'],
      difficulty: 100,
    });
    expect(parsed('5.10d/5.11a', 'route')).toMatchObject({ label: '5.10d/5.11a', difficulty: 95 });
  });

  it.each([
    ['5.12', 'unknown'], // modern YDS needs a letter from 5.10 up
    ['5.9a', 'unknown'],
    ['V5', 'unknown'],
    ['10a', 'unknown'],
  ] as const)('rejects %j (%s)', (input, reason) => {
    expect(parseGrade(input, 'route')).toEqual({ ok: false, reason });
  });
});

describe('convertGrade: boulders (the chosen Font ↔ V table)', () => {
  it.each([
    ['3', 'VB'],
    ['4', 'V0'],
    ['4+', 'V0'],
    ['5', 'V1'],
    ['5+', 'V2'],
    ['6A', 'V3'],
    ['6A+', 'V3'],
    ['6B', 'V4'],
    ['6B+', 'V4'],
    ['6C', 'V5'],
    ['6C+', 'V5'],
    ['7A', 'V6'],
    ['7A+', 'V7'],
    ['7B', 'V8'],
    ['7B+', 'V8'],
    ['7C', 'V9'],
    ['7C+', 'V10'],
    ['8A', 'V11'],
    ['8A+', 'V12'],
    ['8B', 'V13'],
    ['8B+', 'V14'],
    ['8C', 'V15'],
    ['8C+', 'V16'],
    ['9A', 'V17'],
  ])('Font %s is %s', (font, v) => {
    expect(convertGrade(parsed(font, 'boulder'), 'v')).toBe(v);
  });

  it.each([
    ['V9', '7C'],
    ['V6', '7A'],
    ['V8', '7B/7B+'], // V8 covers two Font grades, so both are shown
    ['V3', '6A/6A+'],
    ['V0', '4/4+'],
    ['VB', '3'],
  ])('V %s shows in Font as %s', (v, font) => {
    expect(convertGrade(parsed(v, 'boulder'), 'font')).toBe(font);
  });
});

describe('convertGrade: routes (French ↔ YDS)', () => {
  it.each([
    ['6a', '5.10a'],
    ['6b', '5.10c'],
    ['6c', '5.11a/b'],
    ['6c+', '5.11c'],
    ['7a', '5.11d'],
    ['7b', '5.12b'],
    ['7c', '5.12d'],
    ['8a', '5.13b'],
    ['9a', '5.14d'],
    ['9c', '5.15d'],
    ['5a', '5.8'],
    ['5b', '5.8'],
  ])('French %s is %s', (french, yds) => {
    expect(convertGrade(parsed(french, 'route'), 'yds')).toBe(yds);
  });

  it.each([
    ['5.12d', '7c'],
    ['5.11a', '6c'],
    ['5.11b', '6c'],
    ['5.8', '5a/5b'],
  ])('YDS %s shows in French as %s', (yds, french) => {
    expect(convertGrade(parsed(yds, 'route'), 'french')).toBe(french);
  });

  it('refuses to convert between boulder and route scales', () => {
    expect(() => convertGrade(parsed('7c', 'route'), 'v')).toThrow(/boulder/);
  });
});

describe('round trips', () => {
  const pairs: [GradeFamily, GradeSystem, GradeSystem][] = [
    ['boulder', 'font', 'v'],
    ['boulder', 'v', 'font'],
    ['route', 'french', 'yds'],
    ['route', 'yds', 'french'],
  ];

  it.each(pairs)('every %s grade in %s survives a trip to %s and back', (family, from, to) => {
    for (const label of gradeLabels(from)) {
      const there = parsed(convertGrade(parsed(label, family), to), family);
      const back = parsed(convertGrade(there, from), family);
      // Either the same grade, or a slash grade that includes it.
      expect(back.parts).toContain(label);
    }
  });
});

describe('formatDifficulty', () => {
  it('shows the nearest grade when a value falls between grades', () => {
    expect(formatDifficulty(92, 'font')).toBe('6C');
    expect(formatDifficulty(98, 'font')).toBe('6C+');
  });

  it('shows a slash grade exactly halfway between two grades', () => {
    expect(formatDifficulty(95, 'font')).toBe('6C/6C+');
    expect(formatDifficulty(85, 'v')).toBe('V4/5');
    expect(formatDifficulty(105, 'yds')).toBe('5.11b/c');
  });

  it('clamps values outside the scale to its ends', () => {
    expect(formatDifficulty(-20, 'font')).toBe('3');
    expect(formatDifficulty(999, 'v')).toBe('V17');
  });
});

describe('compareGrades', () => {
  it('orders grades from different scales by difficulty', () => {
    const grades = ['V10', '7A', 'V3', '7C'].map((g) => parsed(g, 'boulder'));
    expect(grades.sort(compareGrades).map((g) => g.label)).toEqual(['V3', '7A', '7C', 'V10']);
  });

  it('puts V8 between 7B and 7B+', () => {
    const grades = ['7B+', 'V8', '7B'].map((g) => parsed(g, 'boulder'));
    expect(grades.sort(compareGrades).map((g) => g.label)).toEqual(['7B', 'V8', '7B+']);
  });
});

describe('gradeLabels', () => {
  it('lists every grade of a scale from easiest to hardest', () => {
    expect(gradeLabels('v')).toHaveLength(19);
    expect(gradeLabels('v')[0]).toBe('VB');
    expect(gradeLabels('font').at(-1)).toBe('9A');
    expect(gradeLabels('french')).toHaveLength(29);
    expect(gradeLabels('yds')).toHaveLength(29);
  });
});
