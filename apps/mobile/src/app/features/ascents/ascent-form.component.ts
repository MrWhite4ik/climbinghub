import type { OnInit } from '@angular/core';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import {
  ASCENT_STYLES,
  DISCIPLINES,
  familyOf,
  isSend,
  type AscentDto,
  type AscentStyle,
  type ClimbDto,
  type Discipline,
  type LocationDto,
  type LocationType,
  type UpdateAscentInput,
} from '@climbinghub/shared';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonText,
  IonTextarea,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, removeOutline, star, starOutline, trashOutline } from 'ionicons/icons';
import { catchError, debounceTime, from, of, switchMap } from 'rxjs';

import { GradeDisplayService } from '../../core/grade-display.service';
import { climbLabel, locationIcon } from '../../core/locations';
import { LogbookApi, type AscentRequest } from '../../core/logbook-api.service';
import { TEXTS } from '../../texts';
import { LocationPickerComponent } from '../locations/location-picker.component';

import {
  ascentFormProblems,
  buildCreateRequest,
  buildUpdateRequest,
  disciplineOf,
  emptyAscentForm,
  formFromAscent,
  gradePreview,
  placeKindFor,
  type AscentField,
  type AscentFormValue,
} from './ascent-form.logic';

export type AscentSave =
  { kind: 'create'; request: AscentRequest } | { kind: 'update'; id: string; request: UpdateAscentInput };

/** Add a climb to a session, or edit one. Shown in a modal by the session page. */
@Component({
  selector: 'app-ascent-form',
  host: { class: 'ion-page' },
  styleUrls: ['ascent-form.component.scss'],
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonText,
    IonTextarea,
    IonTitle,
    IonToolbar,
    LocationPickerComponent,
  ],
  templateUrl: 'ascent-form.component.html',
})
export class AscentFormComponent implements OnInit {
  protected readonly climbLabel = climbLabel;
  protected readonly locationIcon = locationIcon;
  readonly locationId = input.required<string>();
  /** The session's kind of place: outdoors, a new climb can go on one of its boulders. */
  readonly locationType = input<LocationType | null>(null);
  /** The ascent to edit; `null` to add a new one. */
  readonly ascent = input<AscentDto | null>(null);
  readonly busy = input(false);
  readonly errors = input<string[]>([]);
  readonly save = output<AscentSave>();
  readonly remove = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(LogbookApi);
  protected readonly grades = inject(GradeDisplayService);
  protected readonly texts = TEXTS.ascent;
  protected readonly disciplines = DISCIPLINES;
  protected readonly stars = [1, 2, 3, 4, 5];

  protected readonly value = signal<AscentFormValue>(emptyAscentForm());
  /** Show every problem once the user tried to save. */
  protected readonly tried = signal(false);
  protected readonly climbQuery = signal('');
  protected readonly climbs = signal<ClimbDto[]>([]);
  protected readonly chosenClimb = signal<ClimbDto | null>(null);

  protected readonly editing = computed(() => this.ascent() !== null);
  /** Boulder problems on a boulder, routes on a wall. */
  protected readonly placeKind = computed(() => placeKindFor(this.value().discipline));
  /** A new climb at an area, crag or sector can be put on its boulder or wall. */
  protected readonly canChoosePlace = computed(
    () => !this.editing() && ['area', 'crag', 'sector'].includes(this.locationType() ?? ''),
  );
  protected readonly choosingPlace = signal(false);
  protected readonly placeTypes: readonly LocationType[] = ['sector', 'boulder', 'wall'];
  protected readonly createPlaceTypes = computed<readonly LocationType[]>(() => [this.placeKind()]);
  protected readonly problems = computed(() => ascentFormProblems(this.value()));
  protected readonly discipline = computed(() => disciplineOf(this.value()));
  protected readonly styles = computed(() =>
    // Boulders are flashed, not onsighted.
    ASCENT_STYLES.filter((style) => style !== 'onsight' || this.discipline() !== 'boulder'),
  );
  protected readonly isSend = computed(() => isSend(this.value().style));
  protected readonly attemptsLocked = computed(() => ['flash', 'onsight'].includes(this.value().style));
  protected readonly preview = computed(() => gradePreview(this.value().grade, this.value().discipline));
  protected readonly suggestedPreview = computed(() => {
    const discipline = this.discipline();
    return discipline ? gradePreview(this.value().suggestedGrade, discipline) : '';
  });
  protected readonly gradePlaceholder = computed(() => this.texts.gradePlaceholder[familyOf(this.value().discipline)]);

  constructor() {
    addIcons({ addOutline, removeOutline, star, starOutline, trashOutline });
    toObservable(this.climbQuery)
      .pipe(
        debounceTime(250),
        switchMap((query) => from(this.api.findClimbs(this.locationId(), query)).pipe(catchError(() => of([])))),
      )
      .subscribe((climbs) => this.climbs.set(climbs));
  }

  ngOnInit(): void {
    const ascent = this.ascent();
    if (ascent) {
      this.value.set(formFromAscent(ascent));
      this.chosenClimb.set(ascent.climb);
    }
  }

  protected patch(changes: Partial<AscentFormValue>): void {
    this.value.update((value) => ({ ...value, ...changes }));
  }

  /** A field's problem, once it's worth showing: after a save attempt, or once something was typed. */
  protected problem(field: AscentField): string {
    const message = this.problems()[field];
    if (!message) return '';
    const typed = { grade: this.value().grade, suggestedGrade: this.value().suggestedGrade } as Partial<
      Record<AscentField, string>
    >;
    return this.tried() || typed[field]?.trim() ? message : '';
  }

  protected setSource(source: unknown): void {
    if (source === 'existing' || source === 'new') this.patch({ source });
  }

  protected setDiscipline(discipline: unknown): void {
    if (!DISCIPLINES.includes(discipline as Discipline)) return;
    const next = discipline as Discipline;
    this.patch({ discipline: next, ...(next === 'boulder' && this.value().style === 'onsight' && { style: 'flash' }) });
  }

  protected setStyle(style: unknown): void {
    if (!ASCENT_STYLES.includes(style as AscentStyle)) return;
    const next = style as AscentStyle;
    this.patch({
      style: next,
      ...((next === 'flash' || next === 'onsight') && { attempts: 1 }),
      ...(next === 'attempt' && { suggestedGrade: '' }),
    });
  }

  protected pickPlace(place: LocationDto): void {
    this.patch({ place: { id: place.id, name: place.name, type: place.type } });
    this.choosingPlace.set(false);
  }

  protected chooseClimb(climb: ClimbDto): void {
    this.chosenClimb.set(climb);
    this.patch({ climbId: climb.id, climbDiscipline: climb.discipline });
  }

  protected changeAttempts(delta: number): void {
    this.patch({ attempts: Math.min(1000, Math.max(1, this.value().attempts + delta)) });
  }

  protected setAttempts(text: string | null | undefined): void {
    const attempts = Number(text);
    if (Number.isInteger(attempts) && attempts >= 1) this.patch({ attempts: Math.min(1000, attempts) });
  }

  protected rate(stars: number): void {
    // Tapping the current rating again clears it.
    this.patch({ rating: this.value().rating === stars ? null : stars });
  }

  protected submit(): void {
    this.tried.set(true);
    if (Object.keys(this.problems()).length > 0) return;
    const ascent = this.ascent();
    this.save.emit(
      ascent
        ? { kind: 'update', id: ascent.id, request: buildUpdateRequest(this.value()) }
        : { kind: 'create', request: buildCreateRequest(this.value()) },
    );
  }
}
