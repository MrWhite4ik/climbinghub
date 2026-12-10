import { Component } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonText } from '@ionic/angular';

import { GradeConverterComponent } from '../../features/grades/grade-converter.component';
import { TEXTS } from '../../texts';

@Component({
  selector: 'app-profile',
  templateUrl: 'profile.page.html',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonText, GradeConverterComponent],
})
export class ProfilePage {
  protected readonly texts = TEXTS.profile;
}
