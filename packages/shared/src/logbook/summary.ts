import type { GradeFamily } from '../grades/grades.js';
import { familyOf, isSend, type AscentStyle, type Discipline } from './model.js';

export interface AscentForSummary {
  discipline: Discipline;
  /** The climb's displayed difficulty (consensus once there is one). */
  difficulty: number;
  style: AscentStyle;
}

export interface SessionSummary {
  ascentCount: number;
  sendCount: number;
  /** Difficulty of the hardest send per family; missing when nothing was sent. */
  hardestSend: Partial<Record<GradeFamily, number>>;
}

export function summariseAscents(ascents: readonly AscentForSummary[]): SessionSummary {
  const hardestSend: Partial<Record<GradeFamily, number>> = {};
  let sendCount = 0;
  for (const ascent of ascents) {
    if (!isSend(ascent.style)) continue;
    sendCount += 1;
    const family = familyOf(ascent.discipline);
    const best = hardestSend[family];
    if (best === undefined || ascent.difficulty > best) hardestSend[family] = ascent.difficulty;
  }
  return { ascentCount: ascents.length, sendCount, hardestSend };
}
