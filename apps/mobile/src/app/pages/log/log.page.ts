import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  calendarYear,
  lastTwelveMonths,
  type DateRange,
  type HeatmapDto,
  type SessionListItemDto,
} from '@climbinghub/shared';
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
  IonRefresher,
  IonRefresherContent,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  type RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, businessOutline, calendarOutline, leafOutline } from 'ionicons/icons';

import { errorMessages } from '../../core/api-errors';
import { ApiStatusComponent } from '../../core/api-status.component';
import { dateParts, deviceTimeZone, formatMonthYear, formatSessionDate, todayIn } from '../../core/dates';
import { GradeDisplayService } from '../../core/grade-display.service';
import { locationIcon } from '../../core/locations';
import { LogbookApi } from '../../core/logbook-api.service';
import { HeatmapComponent } from '../../features/heatmap/heatmap.component';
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
    IonRefresher,
    IonRefresherContent,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    ApiStatusComponent,
    HeatmapComponent,
  ],
})
export class LogPage {
  protected readonly locationIcon = locationIcon;
  private readonly api = inject(LogbookApi);
  private readonly router = inject(Router);
  protected readonly grades = inject(GradeDisplayService);
  protected readonly texts = TEXTS.log;
  protected readonly summaryTexts = TEXTS.summary;
  protected readonly formatSessionDate = formatSessionDate;
  protected readonly dateParts = dateParts;

  protected readonly heatmapTexts = TEXTS.heatmap;

  protected readonly sessions = signal<SessionListItemDto[] | null>(null);
  protected readonly errors = signal<string[]>([]);

  /** Sessions grouped by calendar month, newest first (the API sorts them). */
  protected readonly months = computed(() => {
    const groups: { key: string; title: string; sessions: SessionListItemDto[] }[] = [];
    for (const session of this.sessions() ?? []) {
      const key = session.date.slice(0, 7);
      const last = groups.at(-1);
      if (last?.key === key) last.sessions.push(session);
      else groups.push({ key, title: formatMonthYear(session.date), sessions: [session] });
    }
    return groups;
  });

  /** The heatmap period: the last 12 months, or a calendar year. */
  protected readonly period = signal<'last12' | number>('last12');
  protected readonly today = signal(todayIn(deviceTimeZone()));
  protected readonly range = computed<DateRange>(() => {
    const period = this.period();
    return period === 'last12' ? lastTwelveMonths(this.today()) : calendarYear(period);
  });
  /** This year back to the year of the oldest session, newest first. */
  protected readonly years = computed(() => {
    const current = Number(this.today().slice(0, 4));
    const oldest = this.sessions()?.at(-1)?.date;
    const first = oldest ? Math.min(Number(oldest.slice(0, 4)), current) : current;
    return Array.from({ length: current - first + 1 }, (_, i) => current - i);
  });
  protected readonly periodText = computed(() => {
    const period = this.period();
    return period === 'last12' ? this.heatmapTexts.inLastTwelveMonths : this.heatmapTexts.inYear(period);
  });
  protected readonly heatmap = signal<HeatmapDto | null>(null);
  protected readonly heatmapLoading = signal(false);
  protected readonly heatmapErrors = signal<string[]>([]);
  /** Only the newest heatmap request may update the page. */
  private heatmapRequest = 0;

  constructor() {
    addIcons({ add, businessOutline, calendarOutline, leafOutline });
  }

  /** Ionic calls this each time the page is shown, e.g. coming back from a session. */
  ionViewWillEnter(): void {
    void this.load();
  }

  protected async load(event?: RefresherCustomEvent): Promise<void> {
    this.today.set(todayIn(deviceTimeZone()));
    try {
      await Promise.all([this.loadSessions(), this.loadHeatmap()]);
    } finally {
      await event?.target.complete();
    }
  }

  /** A heatmap day: its session if there is one, otherwise the day with all of them. */
  protected openDay(date: string): void {
    const onDay = (this.sessions() ?? []).filter((session) => session.date === date);
    const target = onDay.length === 1 ? ['/tabs/log/sessions', onDay[0]!.id] : ['/tabs/log/days', date];
    void this.router.navigate(target);
  }

  protected onPeriodChange(value: unknown): void {
    if (value === 'last12' || typeof value === 'number') {
      this.period.set(value);
      void this.loadHeatmap();
    }
  }

  private async loadSessions(): Promise<void> {
    try {
      this.sessions.set(await this.api.listSessions());
      this.errors.set([]);
    } catch (error) {
      this.errors.set(errorMessages(error));
    }
  }

  protected async loadHeatmap(): Promise<void> {
    const request = ++this.heatmapRequest;
    this.heatmapLoading.set(true);
    try {
      const heatmap = await this.api.heatmap(this.range());
      if (request !== this.heatmapRequest) return;
      this.heatmap.set(heatmap);
      this.heatmapErrors.set([]);
    } catch (error) {
      if (request === this.heatmapRequest) this.heatmapErrors.set(errorMessages(error));
    } finally {
      if (request === this.heatmapRequest) this.heatmapLoading.set(false);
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
