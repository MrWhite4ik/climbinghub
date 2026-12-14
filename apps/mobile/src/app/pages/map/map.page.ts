import { Component } from '@angular/core';
import { IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { mapOutline } from 'ionicons/icons';

import { TEXTS } from '../../texts';

@Component({
  selector: 'app-map',
  templateUrl: 'map.page.html',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonIcon],
})
export class MapPage {
  protected readonly texts = TEXTS.map;

  constructor() {
    addIcons({ mapOutline });
  }
}
