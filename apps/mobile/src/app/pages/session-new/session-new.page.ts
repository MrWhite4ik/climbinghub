import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { errorMessages } from '../../core/api-errors';
import { deviceTimeZone } from '../../core/dates';
import { LogbookApi } from '../../core/logbook-api.service';
import { SessionFormComponent, type SessionFormValue } from '../../features/sessions/session-form.component';
import { TEXTS } from '../../texts';

@Component({
  selector: 'app-session-new',
  imports: [IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, SessionFormComponent],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/log"></ion-back-button></ion-buttons>
        <ion-title>{{ texts.newTitle }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="narrow">
        <app-session-form
          [submitLabel]="texts.start"
          [busy]="busy()"
          [errors]="errors()"
          (submitted)="create($event)"
        />
      </div>
    </ion-content>
  `,
  styles: '.narrow { max-width: 720px; }',
})
export class SessionNewPage {
  private readonly api = inject(LogbookApi);
  private readonly router = inject(Router);
  protected readonly texts = TEXTS.session;
  protected readonly busy = signal(false);
  protected readonly errors = signal<string[]>([]);

  protected async create(value: SessionFormValue): Promise<void> {
    this.busy.set(true);
    this.errors.set([]);
    try {
      const session = await this.api.createSession({
        date: value.date,
        timeZone: deviceTimeZone(),
        locationId: value.location.id,
        ...(value.durationMinutes !== null && { durationMinutes: value.durationMinutes }),
        ...(value.notes.trim() && { notes: value.notes.trim() }),
      });
      // Replace this page, so "back" from the session goes to the list.
      await this.router.navigate(['/tabs/log/sessions', session.id], { replaceUrl: true });
    } catch (error) {
      this.errors.set(errorMessages(error));
    } finally {
      this.busy.set(false);
    }
  }
}
