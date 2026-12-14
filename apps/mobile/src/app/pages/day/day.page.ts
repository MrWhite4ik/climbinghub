import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { aggregateDays, type SessionDto } from '@climbinghub/shared';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { calendarOutline } from 'ionicons/icons';

import { errorMessages } from '../../core/api-errors';
import { formatDuration, formatLongDate, formatSessionDate } from '../../core/dates';
import { GradeDisplayService } from '../../core/grade-display.service';
import { locationIcon } from '../../core/locations';
import { LogbookApi } from '../../core/logbook-api.service';
import { TEXTS } from '../../texts';

/** One calendar day: its totals and every session on it. What a heatmap day opens. */
@Component({
  selector: 'app-day',
  templateUrl: 'day.page.html',
  styleUrls: ['day.page.scss'],
  imports: [
    RouterLink,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
  ],
})
export class DayPage {
  /** Local date from the route, YYYY-MM-DD. */
  readonly date = input.required<string>();

  private readonly api = inject(LogbookApi);
  protected readonly grades = inject(GradeDisplayService);
  protected readonly texts = TEXTS.day;
  protected readonly sessionTexts = TEXTS.session;
  protected readonly summaryTexts = TEXTS.summary;
  protected readonly formatLongDate = formatLongDate;
  protected readonly formatSessionDate = formatSessionDate;
  protected readonly formatDuration = formatDuration;
  protected readonly locationIcon = locationIcon;

  protected readonly sessions = signal<SessionDto[] | null>(null);
  protected readonly errors = signal<string[]>([]);

  /** The whole day: all sessions together. */
  protected readonly total = computed(() => {
    const sessions = this.sessions() ?? [];
    return aggregateDays(sessions)[0];
  });
  protected readonly hardest = computed(() => {
    const total = this.total();
    return total ? this.grades.hardest(total.hardestSend).join(' / ') : '';
  });

  constructor() {
    addIcons({ calendarOutline });
    effect(() => void this.load(this.date()));
  }

  protected async load(date = this.date()): Promise<void> {
    try {
      this.sessions.set(await this.api.sessionsOn(date));
      this.errors.set([]);
    } catch (error) {
      this.errors.set(errorMessages(error));
    }
  }

  /** "3 climbs · 2 sends · hardest 7B" for one session. */
  protected summaryLine(session: SessionDto): string {
    const { summary } = session;
    if (summary.ascentCount === 0) return this.summaryTexts.nothingYet;
    const hardest = this.grades.hardest(summary.hardestSend);
    return [
      this.summaryTexts.climbs(summary.ascentCount),
      this.summaryTexts.sends(summary.sendCount),
      ...(hardest.length > 0 ? [`${this.summaryTexts.hardest} ${hardest.join(' / ')}`] : []),
    ].join(' · ');
  }
}
