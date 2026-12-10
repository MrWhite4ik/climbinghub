import { Component } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonText } from '@ionic/angular';

import { TEXTS } from '../../texts';

@Component({
  selector: 'app-profile',
  templateUrl: 'profile.page.html',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonText],
})
export class ProfilePage {
  protected readonly texts = TEXTS.profile;
}
