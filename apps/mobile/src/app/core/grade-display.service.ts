import { Injectable, signal } from '@angular/core';
import {
  familyOf,
  formatDifficulty,
  type ClimbDto,
  type Discipline,
  type GradeFamily,
  type GradeSystem,
  type SessionSummary,
} from '@climbinghub/shared';

/** Shows grades in the user's chosen scales. The setting screen comes later. */
@Injectable({ providedIn: 'root' })
export class GradeDisplayService {
  readonly scales = signal<Record<GradeFamily, GradeSystem>>({ boulder: 'font', route: 'french' });

  /** A difficulty number as a grade label, for a discipline. */
  label(difficulty: number, discipline: Discipline): string {
    return formatDifficulty(difficulty, this.scales()[familyOf(discipline)]);
  }

  /** The grade a climb shows: its consensus, or its original grade until enough votes. */
  climb(climb: ClimbDto): string {
    return this.label(climb.consensus.difficulty, climb.discipline);
  }

  /** Hardest sends of a session, boulder first: e.g. ["7C", "7c"]. */
  hardest(hardestSend: SessionSummary['hardestSend']): string[] {
    const labels: string[] = [];
    if (hardestSend.boulder !== undefined) labels.push(formatDifficulty(hardestSend.boulder, this.scales().boulder));
    if (hardestSend.route !== undefined) labels.push(formatDifficulty(hardestSend.route, this.scales().route));
    return labels;
  }
}
