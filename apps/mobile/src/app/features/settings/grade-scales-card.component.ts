import { Component, inject } from '@angular/core';
import { BOULDER_SCALES, ROUTE_SCALES, type GradeScales } from '@climbinghub/shared';
import {
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonLabel,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonText,
} from '@ionic/angular';
import type { SegmentChangeEventDetail } from '@ionic/angular';

import { GradeDisplayService } from '../../core/grade-display.service';
import { UserSettingsService } from '../../core/user-settings.service';
import { TEXTS } from '../../texts';

/** Choose the scale grades are shown in: Font or V for boulders, French or YDS for routes. */
@Component({
  selector: 'app-grade-scales-card',
  templateUrl: 'grade-scales-card.component.html',
  styleUrls: ['grade-scales-card.component.scss'],
  imports: [
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonLabel,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonText,
  ],
})
export class GradeScalesCardComponent {
  protected readonly texts = TEXTS.gradeScales;
  protected readonly scales = inject(GradeDisplayService).scales;
  protected readonly settings = inject(UserSettingsService);
  protected readonly options = { boulder: BOULDER_SCALES, route: ROUTE_SCALES } as const;

  setScale<F extends keyof GradeScales>(family: F, scale: GradeScales[F]): void {
    if (this.scales()[family] !== scale) void this.settings.setGradeScale(family, scale);
  }

  protected onBoulderChange(event: CustomEvent<SegmentChangeEventDetail>): void {
    const value = event.detail.value;
    if (value === 'font' || value === 'v') this.setScale('boulder', value);
  }

  protected onRouteChange(event: CustomEvent<SegmentChangeEventDetail>): void {
    const value = event.detail.value;
    if (value === 'french' || value === 'yds') this.setScale('route', value);
  }
}
