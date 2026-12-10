import { formatDifficulty, type GradeSystem } from './grades.js';

/** Below this many votes the original (guidebook or setter) grade is shown. */
export const MIN_CONSENSUS_VOTES = 3;

export interface ConsensusResult {
  difficulty: number;
  voteCount: number;
  /** `original` until there are enough votes. */
  source: 'consensus' | 'original';
}

/**
 * The grade a climb shows: the median of everyone's suggested grades, once
 * there are enough votes. The median ignores single wild votes; when the
 * middle falls between two grades, the display shows both ("6C/6C+").
 *
 * `votes` are difficulty numbers from climbers who sent the climb, one per
 * person. Votes may come from either scale of the climb's family.
 */
export function consensusGrade(votes: readonly number[], originalDifficulty: number): ConsensusResult {
  if (votes.length < MIN_CONSENSUS_VOTES) {
    return { difficulty: originalDifficulty, voteCount: votes.length, source: 'original' };
  }
  return { difficulty: median(votes), voteCount: votes.length, source: 'consensus' };
}

export interface VoteCount {
  label: string;
  count: number;
}

/** How many people voted for each grade, easiest first, shown in `system`. */
export function voteBreakdown(votes: readonly number[], system: GradeSystem): VoteCount[] {
  const counts = new Map<string, { difficulty: number; count: number }>();
  for (const vote of votes) {
    const label = formatDifficulty(vote, system);
    const entry = counts.get(label);
    if (entry) entry.count += 1;
    else counts.set(label, { difficulty: vote, count: 1 });
  }
  return [...counts.entries()]
    .sort(([, a], [, b]) => a.difficulty - b.difficulty)
    .map(([label, { count }]) => ({ label, count }));
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}
