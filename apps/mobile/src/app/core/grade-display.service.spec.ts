import { TestBed } from '@angular/core/testing';
import type { ClimbDto } from '@climbinghub/shared';

import { GradeDisplayService } from './grade-display.service';

const climb = (discipline: ClimbDto['discipline'], difficulty: number): ClimbDto => ({
  id: 'c',
  locationId: 'l',
  name: 'Test',
  discipline,
  setting: 'outdoor',
  grade: { label: 'x', system: 'font', difficulty },
  consensus: { difficulty, voteCount: 0, source: 'original' },
});

describe('GradeDisplayService', () => {
  let grades: GradeDisplayService;

  beforeEach(() => {
    grades = TestBed.inject(GradeDisplayService);
  });

  it('shows boulders in Font and routes in French by default', () => {
    expect(grades.climb(climb('boulder', 150))).toBe('7C');
    expect(grades.climb(climb('sport', 160))).toBe('7c');
  });

  it('follows the chosen scales', () => {
    grades.scales.set({ boulder: 'v', route: 'yds' });
    expect(grades.climb(climb('boulder', 150))).toBe('V9');
    expect(grades.climb(climb('trad', 160))).toBe('5.12d');
  });

  it('shows a session’s hardest sends', () => {
    expect(grades.hardest({ boulder: 150, route: 160 })).toEqual(['7C', '7c']);
    expect(grades.hardest({})).toEqual([]);
  });
});
