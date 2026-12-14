import { Component } from '@angular/core';
import { IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { podiumOutline } from 'ionicons/icons';

import { GradeConverterComponent } from '../../features/grades/grade-converter.component';
import { GradeScalesCardComponent } from '../../features/settings/grade-scales-card.component';
import { TEXTS } from '../../texts';

@Component({
  selector: 'app-profile',
  templateUrl: 'profile.page.html',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonIcon, GradeScalesCardComponent, GradeConverterComponent],
})
export class ProfilePage {
  protected readonly texts = TEXTS.profile;

  constructor() {
    addIcons({ podiumOutline });
  }
}
