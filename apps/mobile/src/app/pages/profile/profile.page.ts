import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { gridOutline, podiumOutline } from 'ionicons/icons';

import { GradeConverterComponent } from '../../features/grades/grade-converter.component';
import { KilterImportComponent } from '../../features/imports/kilter-import.component';
import { GradeScalesCardComponent } from '../../features/settings/grade-scales-card.component';
import { TEXTS } from '../../texts';

@Component({
  selector: 'app-profile',
  templateUrl: 'profile.page.html',
  styleUrls: ['profile.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonModal,
    GradeScalesCardComponent,
    GradeConverterComponent,
    KilterImportComponent,
  ],
})
export class ProfilePage {
  private readonly router = inject(Router);
  protected readonly texts = TEXTS.profile;
  protected readonly importTexts = TEXTS.kilterImport;
  protected readonly importOpen = signal(false);

  constructor() {
    addIcons({ gridOutline, podiumOutline });
  }

  /** Set by "View log": go there once the sheet has finished closing. */
  private showLogAfterClose = false;

  protected showLog(): void {
    this.showLogAfterClose = true;
    this.importOpen.set(false);
  }

  protected onImportClosed(): void {
    this.importOpen.set(false);
    if (this.showLogAfterClose) {
      this.showLogAfterClose = false;
      void this.router.navigateByUrl('/tabs/log');
    }
  }
}
