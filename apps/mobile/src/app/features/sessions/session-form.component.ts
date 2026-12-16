import type { OnInit } from '@angular/core';
import { Component, computed, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LOCATION_TYPES, isVenue, type LocationDto } from '@climbinghub/shared';
import {
  IonButton,
  IonDatetime,
  IonDatetimeButton,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonText,
  IonTextarea,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { businessOutline, leafOutline } from 'ionicons/icons';

import { deviceTimeZone, formatDuration, todayIn } from '../../core/dates';
import { locationIcon } from '../../core/locations';
import { TEXTS } from '../../texts';
import { LocationPickerComponent } from '../locations/location-picker.component';

export interface SessionFormValue {
  date: string;
  location: LocationDto;
  durationMinutes: number | null;
  notes: string;
}

/** Date, location, duration and notes: used to start a session and to edit one. */
@Component({
  selector: 'app-session-form',
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonDatetime,
    IonDatetimeButton,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonModal,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonText,
    IonTextarea,
    LocationPickerComponent,
  ],
  styles: `
    .actions {
      margin-top: var(--ch-space-6);
    }
    .form-error {
      margin: var(--ch-space-3) var(--ch-space-1) 0;
    }
    app-location-picker {
      display: block;
      padding: 0 var(--ch-space-2) var(--ch-space-2);
    }
  `,
  template: `
    <form class="ch-form" [formGroup]="form" (ngSubmit)="submit()">
      <ion-list class="ch-list" lines="inset">
        <ion-item>
          <ion-label>{{ texts.date }}</ion-label>
          <ion-datetime-button slot="end" datetime="session-date"></ion-datetime-button>
        </ion-item>
        <ion-modal [keepContentsMounted]="true">
          <ng-template>
            <ion-datetime
              id="session-date"
              presentation="date"
              [max]="today"
              [firstDayOfWeek]="1"
              formControlName="date"
            ></ion-datetime>
          </ng-template>
        </ion-modal>

        <ion-item lines="none">
          <ion-label>{{ texts.location }}</ion-label>
          @if (location(); as chosen) {
            <ion-note slot="end" data-testid="session-location">
              <ion-icon [name]="locationIcon(chosen.type)"></ion-icon>
              {{ chosen.name }}
            </ion-note>
            @if (!locationLocked()) {
              <ion-button slot="end" fill="clear" size="small" (click)="location.set(null)">
                {{ locationTexts.change }}
              </ion-button>
            }
          }
        </ion-item>
        @if (!location()) {
          <app-location-picker [types]="venueTypes" (picked)="location.set($event)" />
        }
        @if (locationLocked()) {
          <ion-item lines="none"
            ><ion-note>{{ texts.locationLocked }}</ion-note></ion-item
          >
        }

        <ion-item>
          <ion-select
            [label]="texts.duration"
            interface="popover"
            formControlName="durationMinutes"
            [placeholder]="texts.noDuration"
            data-testid="session-duration"
          >
            <ion-select-option [value]="null">{{ texts.noDuration }}</ion-select-option>
            @for (minutes of durations; track minutes) {
              <ion-select-option [value]="minutes">{{ formatDuration(minutes) }}</ion-select-option>
            }
          </ion-select>
        </ion-item>

        <ion-item>
          <ion-textarea
            [label]="texts.notes"
            labelPlacement="stacked"
            [placeholder]="texts.notesPlaceholder"
            [autoGrow]="true"
            formControlName="notes"
            data-testid="session-notes"
          ></ion-textarea>
        </ion-item>
      </ion-list>

      @for (message of errors(); track message) {
        <ion-text color="danger"
          ><p class="form-error" role="alert">{{ message }}</p></ion-text
        >
      }

      <div class="actions">
        <ion-button expand="block" type="submit" [disabled]="!canSubmit() || busy()" data-testid="session-submit">
          {{ submitLabel() }}
        </ion-button>
        @if (cancellable()) {
          <ion-button expand="block" fill="clear" (click)="cancelled.emit()">{{ texts.cancel }}</ion-button>
        }
      </div>
    </form>
  `,
})
export class SessionFormComponent implements OnInit {
  protected readonly locationIcon = locationIcon;
  /** A session is at a venue, not on a single boulder or wall. */
  protected readonly venueTypes = LOCATION_TYPES.filter(isVenue);
  readonly initial = input<SessionFormValue | null>(null);
  readonly locationLocked = input(false);
  readonly submitLabel = input<string>(TEXTS.session.save);
  readonly cancellable = input(false);
  readonly busy = input(false);
  readonly errors = input<string[]>([]);
  readonly submitted = output<SessionFormValue>();
  readonly cancelled = output<void>();

  protected readonly texts = TEXTS.session;
  protected readonly locationTexts = TEXTS.location;
  protected readonly today = todayIn(deviceTimeZone());
  protected readonly durations = [30, 60, 90, 120, 150, 180, 210, 240, 300, 360, 420, 480];
  protected readonly formatDuration = formatDuration;

  protected readonly location = signal<LocationDto | null>(null);
  protected readonly canSubmit = computed(() => this.location() !== null);

  protected readonly form = new FormGroup({
    date: new FormControl(this.today, { nonNullable: true, validators: [Validators.required] }),
    durationMinutes: new FormControl<number | null>(null),
    notes: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    addIcons({ businessOutline, leafOutline });
  }

  ngOnInit(): void {
    const initial = this.initial();
    if (initial) {
      this.form.setValue({ date: initial.date, durationMinutes: initial.durationMinutes, notes: initial.notes });
      this.location.set(initial.location);
    }
  }

  protected submit(): void {
    const location = this.location();
    if (!location || this.form.invalid) return;
    const { date, durationMinutes, notes } = this.form.getRawValue();
    // ion-datetime may add a time; a session only has a calendar date.
    this.submitted.emit({ date: date.slice(0, 10), location, durationMinutes, notes });
  }
}
