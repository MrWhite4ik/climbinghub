import { Component } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonText } from '@ionic/angular';

import { ApiStatusComponent } from '../../core/api-status.component';
import { TEXTS } from '../../texts';

@Component({
  selector: 'app-log',
  templateUrl: 'log.page.html',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonText, ApiStatusComponent],
})
export class LogPage {
  protected readonly texts = TEXTS.log;
}
