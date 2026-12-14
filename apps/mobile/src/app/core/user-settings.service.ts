import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { GradeScales, UpdateSettingsInput, UserSettingsDto } from '@climbinghub/shared';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';

import { errorMessages } from './api-errors';
import { GradeDisplayService } from './grade-display.service';

/** Loads and saves the user's settings (`/api/me/settings`) and applies them to the app. */
@Injectable({ providedIn: 'root' })
export class UserSettingsService {
  private readonly http = inject(HttpClient);
  private readonly grades = inject(GradeDisplayService);
  private readonly url = `${environment.apiUrl}/me/settings`;
  /** Counts changes made here, so a slow first load never overwrites one. */
  private changes = 0;

  /** Why the last change could not be saved; empty when it was. */
  readonly saveErrors = signal<string[]>([]);

  /** Called once at start-up. Until it answers, or if it fails, the defaults stay. */
  async load(): Promise<void> {
    const changesBefore = this.changes;
    try {
      const settings = await firstValueFrom(this.http.get<UserSettingsDto>(this.url));
      if (this.changes === changesBefore) this.grades.scales.set(settings.gradeScales);
    } catch {
      // Keep the defaults: the server status on the log screen already says it is offline.
    }
  }

  /** Shows the new scale at once; goes back to the old one if saving fails. */
  async setGradeScale<F extends keyof GradeScales>(family: F, scale: GradeScales[F]): Promise<void> {
    this.changes++;
    const previous = this.grades.scales();
    this.grades.scales.set({ ...previous, [family]: scale });
    this.saveErrors.set([]);
    const change: UpdateSettingsInput = { gradeScales: { [family]: scale } };
    try {
      const settings = await firstValueFrom(this.http.patch<UserSettingsDto>(this.url, change));
      this.grades.scales.set(settings.gradeScales);
    } catch (error) {
      this.grades.scales.set(previous);
      this.saveErrors.set(errorMessages(error));
    }
  }
}
