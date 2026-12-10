import { Component } from '@angular/core';
import { IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { calendarOutline, mapOutline, personOutline } from 'ionicons/icons';

import { TEXTS } from '../texts';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage {
  protected readonly texts = TEXTS.tabs;

  constructor() {
    addIcons({ calendarOutline, mapOutline, personOutline });
  }
}
