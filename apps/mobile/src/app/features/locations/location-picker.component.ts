import { Component, computed, inject, output, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import type { LocationDto, LocationType } from '@climbinghub/shared';
import {
  IonButton,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonText,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircleOutline, businessOutline, leafOutline } from 'ionicons/icons';
import { catchError, debounceTime, from, of, switchMap } from 'rxjs';

import { errorMessages } from '../../core/api-errors';
import { locationIcon } from '../../core/locations';
import { LogbookApi } from '../../core/logbook-api.service';
import { TEXTS } from '../../texts';

/** Search crags and gyms by name, or create a new one. */
@Component({
  selector: 'app-location-picker',
  imports: [
    IonButton,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonText,
  ],
  template: `
    <ion-searchbar
      [placeholder]="texts.search"
      [debounce]="0"
      (ionInput)="query.set($event.detail.value ?? '')"
      data-testid="location-search"
    ></ion-searchbar>

    <ion-list lines="full">
      @for (location of results(); track location.id) {
        <ion-item
          button
          [detail]="false"
          (click)="picked.emit(location)"
          [attr.data-testid]="'location-' + location.id"
        >
          <ion-icon slot="start" [name]="locationIcon(location.type)"></ion-icon>
          <ion-label>{{ location.name }}</ion-label>
          <ion-note slot="end">{{ texts.types[location.type] }}</ion-note>
        </ion-item>
      }

      @if (canCreate()) {
        <ion-item lines="none">
          <ion-segment [value]="newType()" (ionChange)="setType($event.detail.value)">
            <ion-segment-button value="crag"
              ><ion-label>{{ texts.types.crag }}</ion-label></ion-segment-button
            >
            <ion-segment-button value="gym"
              ><ion-label>{{ texts.types.gym }}</ion-label></ion-segment-button
            >
          </ion-segment>
        </ion-item>
        <ion-item lines="none">
          <ion-button fill="clear" (click)="create()" [disabled]="busy()" data-testid="location-create">
            <ion-icon slot="start" name="add-circle-outline"></ion-icon>
            {{ texts.create(query().trim()) }}
          </ion-button>
        </ion-item>
      } @else if (query().trim() && results().length === 0) {
        <ion-item lines="none"
          ><ion-note>{{ texts.none }}</ion-note></ion-item
        >
      }
    </ion-list>

    @for (message of errors(); track message) {
      <ion-text color="danger"
        ><p class="ion-padding-horizontal" role="alert">{{ message }}</p></ion-text
      >
    }
  `,
})
export class LocationPickerComponent {
  protected readonly locationIcon = locationIcon;
  readonly picked = output<LocationDto>();

  private readonly api = inject(LogbookApi);
  protected readonly texts = TEXTS.location;
  protected readonly query = signal('');
  protected readonly results = signal<LocationDto[]>([]);
  protected readonly newType = signal<LocationType>('crag');
  protected readonly busy = signal(false);
  protected readonly errors = signal<string[]>([]);

  /** Offer "Create" when the typed name isn't one of the results. */
  protected readonly canCreate = computed(() => {
    const name = this.query().trim().toLowerCase();
    return name.length > 0 && !this.results().some((location) => location.name.toLowerCase() === name);
  });

  constructor() {
    addIcons({ addCircleOutline, businessOutline, leafOutline });
    toObservable(this.query)
      .pipe(
        debounceTime(250),
        switchMap((query) => from(this.api.findLocations(query)).pipe(catchError(() => of([])))),
      )
      .subscribe((locations) => this.results.set(locations));
  }

  protected setType(value: unknown): void {
    if (value === 'crag' || value === 'gym') this.newType.set(value);
  }

  protected async create(): Promise<void> {
    this.busy.set(true);
    this.errors.set([]);
    try {
      this.picked.emit(await this.api.createLocation({ name: this.query().trim(), type: this.newType() }));
    } catch (error) {
      this.errors.set(errorMessages(error));
    } finally {
      this.busy.set(false);
    }
  }
}
