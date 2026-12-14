import type { OnInit } from '@angular/core';
import { Component, computed, inject } from '@angular/core';
import { IonChip, IonLabel } from '@ionic/angular';

import { TEXTS } from '../texts';

import { ApiStatusService } from './api-status.service';

const COLORS = { loading: 'medium', ok: 'success', degraded: 'warning', offline: 'danger' } as const;

/**
 * Says so when the API (or its database) can't be reached. Silent while all
 * is well: a working server is not news.
 */
@Component({
  selector: 'app-api-status',
  imports: [IonChip, IonLabel],
  template: `
    @if (state() === 'offline' || state() === 'degraded') {
      <ion-chip [color]="color()" role="status" data-testid="api-status">
        <ion-label>{{ texts.label }}: {{ texts[state()] }}</ion-label>
      </ion-chip>
    }
  `,
})
export class ApiStatusComponent implements OnInit {
  private readonly apiStatus = inject(ApiStatusService);

  protected readonly texts = TEXTS.apiStatus;
  protected readonly state = this.apiStatus.state;
  protected readonly color = computed(() => COLORS[this.state()]);

  ngOnInit(): void {
    this.apiStatus.refresh();
  }
}
