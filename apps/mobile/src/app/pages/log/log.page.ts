import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { SessionListItemDto } from '@climbinghub/shared';
import {
  IonButton,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  type RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, businessOutline, leafOutline } from 'ionicons/icons';

import { errorMessages } from '../../core/api-errors';
import { ApiStatusComponent } from '../../core/api-status.component';
import { formatSessionDate } from '../../core/dates';
import { GradeDisplayService } from '../../core/grade-display.service';
import { LogbookApi } from '../../core/logbook-api.service';
import { TEXTS } from '../../texts';

@Component({
  selector: 'app-log',
  templateUrl: 'log.page.html',
  styleUrls: ['log.page.scss'],
  imports: [
    RouterLink,
    IonButton,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    ApiStatusComponent,
  ],
})
export class LogPage {
  private readonly api = inject(LogbookApi);
  protected readonly grades = inject(GradeDisplayService);
  protected readonly texts = TEXTS.log;
  protected readonly summaryTexts = TEXTS.summary;
  protected readonly formatSessionDate = formatSessionDate;

  protected readonly sessions = signal<SessionListItemDto[] | null>(null);
  protected readonly errors = signal<string[]>([]);

  constructor() {
    addIcons({ add, businessOutline, leafOutline });
  }

  /** Ionic calls this each time the page is shown, e.g. coming back from a session. */
  ionViewWillEnter(): void {
    void this.load();
  }

  protected async load(event?: RefresherCustomEvent): Promise<void> {
    try {
      this.sessions.set(await this.api.listSessions());
      this.errors.set([]);
    } catch (error) {
      this.errors.set(errorMessages(error));
    } finally {
      await event?.target.complete();
    }
  }

  protected summaryLine(session: SessionListItemDto): string {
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
