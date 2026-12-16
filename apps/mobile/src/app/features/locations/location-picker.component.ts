import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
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
import { addCircleOutline } from 'ionicons/icons';
import { catchError, debounceTime, from, of, switchMap } from 'rxjs';

import { errorMessages } from '../../core/api-errors';
import { formatPath, locationIcon } from '../../core/locations';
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
          <ion-icon slot="start" [name]="locationIcon(location.type)" aria-hidden="true"></ion-icon>
          <ion-label>
            {{ location.name }}
            @if (formatPath(location.path); as path) {
              <p data-testid="location-path">{{ path }}</p>
            }
          </ion-label>
          <ion-note slot="end">{{ texts.types[location.type] }}</ion-note>
        </ion-item>
      }

      @if (canCreate()) {
        @if (createTypes().length > 1) {
          <ion-item lines="none">
            <ion-segment [value]="newType()" (ionChange)="setType($event.detail.value)">
              @for (type of createTypes(); track type) {
                <ion-segment-button [value]="type" [attr.data-testid]="'new-type-' + type">
                  <ion-label>{{ texts.types[type] }}</ion-label>
                </ion-segment-button>
              }
            </ion-segment>
          </ion-item>
        }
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
  protected readonly formatPath = formatPath;
  /** Kinds of place to list; all when null. */
  readonly types = input<readonly LocationType[] | null>(null);
  /** Kinds of place "Create" can make, the first chosen by default. */
  readonly createTypes = input<readonly LocationType[]>(['crag', 'gym']);
  /** Search only inside this place (e.g. the boulders of a session's crag). */
  readonly within = input<string | null>(null);
  /** Where a created place goes; at the top when null. */
  readonly parentId = input<string | null>(null);
  readonly picked = output<LocationDto>();

  private readonly api = inject(LogbookApi);
  protected readonly texts = TEXTS.location;
  protected readonly query = signal('');
  private readonly found = signal<LocationDto[]>([]);
  protected readonly results = computed(() => {
    const types = this.types();
    return types ? this.found().filter((location) => types.includes(location.type)) : this.found();
  });
  protected readonly newType = linkedSignal<LocationType>(() => this.createTypes()[0] ?? 'crag');
  protected readonly busy = signal(false);
  protected readonly errors = signal<string[]>([]);

  /** Offer "Create" when the typed name isn't one of the results. */
  protected readonly canCreate = computed(() => {
    const name = this.query().trim().toLowerCase();
    return name.length > 0 && !this.results().some((location) => location.name.toLowerCase() === name);
  });

  constructor() {
    addIcons({ addCircleOutline });
    toObservable(this.query)
      .pipe(
        debounceTime(250),
        switchMap((query) =>
          from(this.api.findLocations(query, this.within() ?? undefined)).pipe(catchError(() => of([]))),
        ),
      )
      .subscribe((locations) => this.found.set(locations));
  }

  protected setType(value: unknown): void {
    const type = this.createTypes().find((candidate) => candidate === value);
    if (type) this.newType.set(type);
  }

  protected async create(): Promise<void> {
    this.busy.set(true);
    this.errors.set([]);
    try {
      const parentId = this.parentId();
      this.picked.emit(
        await this.api.createLocation({
          name: this.query().trim(),
          type: this.newType(),
          ...(parentId && { parentId }),
        }),
      );
    } catch (error) {
      this.errors.set(errorMessages(error));
    } finally {
      this.busy.set(false);
    }
  }
}
