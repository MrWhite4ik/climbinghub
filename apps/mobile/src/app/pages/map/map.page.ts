import { Component } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonText } from '@ionic/angular';

import { TEXTS } from '../../texts';

@Component({
  selector: 'app-map',
  templateUrl: 'map.page.html',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonText],
})
export class MapPage {
  protected readonly texts = TEXTS.map;
}
