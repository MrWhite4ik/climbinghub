import { describe, expect, it } from 'vitest';
import { consensusGrade, MIN_CONSENSUS_VOTES, voteBreakdown } from './consensus.js';
import { formatDifficulty, parseGrade, type GradeFamily } from './grades.js';

function difficulty(input: string, family: GradeFamily = 'boulder'): number {
  const result = parseGrade(input, family);
  if (!result.ok) throw new Error(`bad grade ${input}`);
  return result.grade.difficulty;
}

const votes = (...grades: string[]) => grades.map((g) => difficulty(g));
const repeat = (grade: string, times: number) => Array<string>(times).fill(grade);

describe('consensusGrade', () => {
  const original = difficulty('6C');

  it('needs at least 3 votes', () => {
    expect(MIN_CONSENSUS_VOTES).toBe(3);
  });

  it('keeps the original grade with too few votes', () => {
    expect(consensusGrade(votes('7A', '7A'), original)).toEqual({
      difficulty: original,
      voteCount: 2,
      source: 'original',
    });
  });

  it('uses the votes once there are enough', () => {
    expect(consensusGrade(votes('6C+', '6C+', '6C+'), original)).toEqual({
      difficulty: difficulty('6C+'),
      voteCount: 3,
      source: 'consensus',
    });
  });

  it('shows a slash grade when 10 climbers are split evenly', () => {
    const result = consensusGrade(votes(...repeat('6C', 5), ...repeat('6C+', 5)), original);
    expect(formatDifficulty(result.difficulty, 'font')).toBe('6C/6C+');
  });

  it('follows the majority when the split is not even', () => {
    const result = consensusGrade(votes(...repeat('6C', 6), ...repeat('6C+', 4)), original);
    expect(formatDifficulty(result.difficulty, 'font')).toBe('6C');
  });

  it('is barely moved by one wild vote', () => {
    const result = consensusGrade(votes('6C', '6C', '6C', '6C', '7C'), original);
    expect(formatDifficulty(result.difficulty, 'font')).toBe('6C');
  });

  it('counts slash votes as halfway between their grades', () => {
    const result = consensusGrade(votes('6C/6C+', '6C/6C+', '6C/6C+'), original);
    expect(formatDifficulty(result.difficulty, 'font')).toBe('6C/6C+');
  });

  it('works the same whichever scale people voted in', () => {
    const mixed = consensusGrade(votes('7C', 'V9', '7C', 'V9'), original);
    expect(formatDifficulty(mixed.difficulty, 'font')).toBe('7C');
    expect(formatDifficulty(mixed.difficulty, 'v')).toBe('V9');
  });

  it('does not change the votes it was given', () => {
    const given = votes('7A', '6C', '6C+');
    consensusGrade(given, original);
    expect(given).toEqual(votes('7A', '6C', '6C+'));
  });
});

describe('voteBreakdown', () => {
  it('counts votes per grade, easiest first, in the viewer’s scale', () => {
    const given = votes('6C+', '6C', '6C/6C+', '7A', '6C', '6C+', '6C', '6C+', '6C', '6C+');
    expect(voteBreakdown(given, 'font')).toEqual([
      { label: '6C', count: 4 },
      { label: '6C/6C+', count: 1 },
      { label: '6C+', count: 4 },
      { label: '7A', count: 1 },
    ]);
  });

  it('merges votes that look the same in the viewer’s scale', () => {
    expect(voteBreakdown(votes('6C', '6C+', 'V5'), 'v')).toEqual([{ label: 'V5', count: 3 }]);
  });

  it('is empty without votes', () => {
    expect(voteBreakdown([], 'font')).toEqual([]);
  });
});
