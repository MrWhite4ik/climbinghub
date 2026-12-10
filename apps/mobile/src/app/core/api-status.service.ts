import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { HealthResponse } from '@climbinghub/shared';

import { environment } from '../../environments/environment';

/** `offline` means the API could not be reached at all. */
export type ApiState = 'loading' | 'ok' | 'degraded' | 'offline';

@Injectable({ providedIn: 'root' })
export class ApiStatusService {
  private readonly http = inject(HttpClient);
  private readonly stateSignal = signal<ApiState>('loading');

  readonly state = this.stateSignal.asReadonly();

  refresh(): void {
    this.stateSignal.set('loading');
    this.http.get<HealthResponse>(`${environment.apiUrl}/health`).subscribe({
      next: (health) => this.stateSignal.set(health.status),
      error: () => this.stateSignal.set('offline'),
    });
  }
}
