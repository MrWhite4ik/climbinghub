import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { AscentDto, SessionDto } from '@climbinghub/shared';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  businessOutline,
  createOutline,
  leafOutline,
  star,
  timeOutline,
  trashOutline,
  trendingUpOutline,
} from 'ionicons/icons';

import { errorMessages } from '../../core/api-errors';
import { formatDuration, formatLongDate, formatSessionDate } from '../../core/dates';
import { GradeDisplayService } from '../../core/grade-display.service';
import { climbLabel, locationIcon } from '../../core/locations';
import { LogbookApi } from '../../core/logbook-api.service';
import { AscentFormComponent, type AscentSave } from '../../features/ascents/ascent-form.component';
import { SessionFormComponent, type SessionFormValue } from '../../features/sessions/session-form.component';
import { TEXTS } from '../../texts';

@Component({
  selector: 'app-session-detail',
  templateUrl: 'session-detail.page.html',
  styleUrls: ['session-detail.page.scss'],
  imports: [
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonModal,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    AscentFormComponent,
    SessionFormComponent,
  ],
})
export class SessionDetailPage {
  protected readonly locationIcon = locationIcon;
  protected readonly climbLabel = climbLabel;
  /** From the route `/tabs/log/sessions/:id`. */
  readonly id = input.required<string>();

  private readonly api = inject(LogbookApi);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertController);
  protected readonly grades = inject(GradeDisplayService);
  protected readonly texts = TEXTS.session;
  protected readonly ascentTexts = TEXTS.ascent;
  protected readonly summaryTexts = TEXTS.summary;
  protected readonly formatSessionDate = formatSessionDate;
  protected readonly formatDuration = formatDuration;
  protected readonly formatLongDate = formatLongDate;
  protected readonly locationTypes = TEXTS.location.types;

  protected readonly session = signal<SessionDto | null>(null);
  protected readonly loadErrors = signal<string[]>([]);

  protected readonly editingSession = signal(false);
  /** `undefined`: closed; `null`: adding a climb; an ascent: editing it. */
  protected readonly ascentModal = signal<AscentDto | null | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly formErrors = signal<string[]>([]);

  protected readonly hardest = computed(() => {
    const session = this.session();
    return session ? this.grades.hardest(session.summary.hardestSend).join(' / ') : '';
  });
  protected readonly sessionFormValue = computed<SessionFormValue | null>(() => {
    const session = this.session();
    if (!session) return null;
    return {
      date: session.date,
      location: session.location,
      durationMinutes: session.durationMinutes ?? null,
      notes: session.notes ?? '',
    };
  });

  constructor() {
    addIcons({ add, businessOutline, createOutline, leafOutline, star, timeOutline, trashOutline, trendingUpOutline });
    effect(() => void this.load(this.id()));
  }

  protected async load(id = this.id()): Promise<void> {
    try {
      this.session.set(await this.api.getSession(id));
      this.loadErrors.set([]);
    } catch (error) {
      this.loadErrors.set(errorMessages(error));
    }
  }

  protected openAscent(ascent: AscentDto | null): void {
    this.formErrors.set([]);
    this.ascentModal.set(ascent);
  }

  protected openSessionEdit(): void {
    this.formErrors.set([]);
    this.editingSession.set(true);
  }

  protected async saveSession(value: SessionFormValue): Promise<void> {
    await this.run(async () => {
      this.session.set(
        await this.api.updateSession(this.id(), {
          date: value.date,
          locationId: value.location.id,
          durationMinutes: value.durationMinutes,
          notes: value.notes.trim() || null,
        }),
      );
      this.editingSession.set(false);
    });
  }

  protected async saveAscent(save: AscentSave): Promise<void> {
    await this.run(async () => {
      if (save.kind === 'create') await this.api.addAscent(this.id(), save.request);
      else await this.api.updateAscent(save.id, save.request);
      this.ascentModal.set(undefined);
      await this.load();
    });
  }

  protected async deleteAscent(ascent: AscentDto): Promise<void> {
    if (!(await this.confirm(this.ascentTexts.deleteConfirm, this.ascentTexts.delete))) return;
    await this.run(async () => {
      await this.api.deleteAscent(ascent.id);
      this.ascentModal.set(undefined);
      await this.load();
    });
  }

  protected async deleteSession(): Promise<void> {
    if (!(await this.confirm(this.texts.deleteConfirm, this.texts.delete))) return;
    await this.run(async () => {
      await this.api.deleteSession(this.id());
      await this.router.navigate(['/tabs/log'], { replaceUrl: true });
    });
  }

  protected styleLine(ascent: AscentDto): string {
    // "Redpoint · 3 tries"; a single try isn't worth mentioning.
    const style = this.ascentTexts.styles[ascent.style];
    return ascent.attempts > 1 ? `${style} · ${this.ascentTexts.tries(ascent.attempts)}` : style;
  }

  /** Runs a change; API errors are shown in the open form. */
  private async run(change: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.formErrors.set([]);
    try {
      await change();
    } catch (error) {
      this.formErrors.set(errorMessages(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async confirm(message: string, action: string): Promise<boolean> {
    const alert = await this.alerts.create({
      message,
      buttons: [
        { text: this.texts.cancel, role: 'cancel' },
        { text: action, role: 'destructive' },
      ],
    });
    await alert.present();
    return (await alert.onDidDismiss()).role === 'destructive';
  }
}
