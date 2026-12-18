import { Component, DestroyRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import {
  LOCATION_VISIBILITIES,
  childTypes,
  isPinnable,
  type LatLng,
  type LocationDto,
  type LocationVisibility,
} from '@climbinghub/shared';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { keyOutline, locateOutline } from 'ionicons/icons';

import { environment } from '../../../environments/environment';
import { errorMessages } from '../../core/api-errors';
import { LOCATION_SOURCE } from '../../core/geo/location-source';
import { PinSampler, type SamplerState } from '../../core/geo/pin-sampler';
import { formatPath } from '../../core/locations';
import { LogbookApi } from '../../core/logbook-api.service';
import { MapTilesService } from '../../core/map/map-tiles.service';
import type { TileSource } from '../../core/map/tile-source';
import { MapViewComponent, type AccuracyCircle, type MapPosition } from '../../features/map/map-view.component';
import { PIN_ZOOM, inheritedRestriction, pinRequest, startView } from '../../features/map/pin-editor.logic';
import { TEXTS } from '../../texts';

/** Placing a pin by hand needs at least this zoom (a few metres per screen pixel). */
const MIN_PLACING_ZOOM = 16;

/**
 * Places or moves a location's pin: the map moves under a fixed crosshair,
 * "Use my GPS" averages readings for a while and centres the map on them.
 */
@Component({
  selector: 'app-pin-editor',
  templateUrl: 'pin-editor.page.html',
  styleUrl: 'pin-editor.page.scss',
  imports: [
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
    MapViewComponent,
  ],
})
export class PinEditorPage {
  /** The location id, from the route. */
  readonly id = input.required<string>();

  private readonly api = inject(LogbookApi);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertController);
  private readonly locationSource = inject(LOCATION_SOURCE);
  private readonly mapTiles = inject(MapTilesService);
  private readonly mapView = viewChild(MapViewComponent);
  protected readonly texts = TEXTS.pinEditor;
  protected readonly mapTexts = TEXTS.map;
  private readonly typeNames = TEXTS.location.types;
  protected readonly visibilities = LOCATION_VISIBILITIES;
  protected readonly formatPath = formatPath;

  protected readonly tiles = signal<TileSource | null | undefined>(undefined);
  protected readonly place = signal<LocationDto | null>(null);
  /** The place it sits in, for a new boulder's starting view. */
  protected readonly parent = signal<LocationDto | null>(null);
  protected readonly loadErrors = signal<string[]>([]);
  protected readonly errors = signal<string[]>([]);
  protected readonly busy = signal(false);
  /** Where the crosshair is: the pin to save. */
  protected readonly centre = signal<LatLng | null>(null);
  protected readonly zoom = signal(0);
  protected readonly gps = signal<SamplerState | null>(null);
  protected readonly visibility = signal<LocationVisibility>('public');
  protected readonly sensitive = signal(false);

  protected readonly sampling = computed(() => this.gps()?.status === 'sampling');
  protected readonly secondsLeft = computed(() => {
    const state = this.gps();
    return state ? Math.ceil((state.durationMs - state.elapsedMs) / 1000) : 0;
  });
  /** The request Save would send; its accuracy tells whether GPS placed the pin. */
  protected readonly request = computed(() => {
    const centre = this.centre();
    return centre
      ? pinRequest(centre, this.gps()?.result ?? null, { visibility: this.visibility(), sensitive: this.sensitive() })
      : null;
  });
  /** A saved pin, a GPS position, or a close-up view: never the zoomed-out start. */
  protected readonly canSave = computed(
    () =>
      this.request() !== null &&
      !this.sampling() &&
      (this.place()?.pin !== undefined || this.gps()?.result != null || this.zoom() >= MIN_PLACING_ZOOM),
  );
  protected readonly pinnable = computed(() => {
    const place = this.place();
    return place ? isPinnable(place.type) : true;
  });
  /** A stricter rule from a place above, which the editor explains. */
  protected readonly inherited = computed(() => inheritedRestriction(this.place()?.access));
  /** Crags and sectors get "Add a boulder here". */
  /** What may be added inside this place (the shared hierarchy rules), most common first. */
  protected readonly insideTypes = computed(() => {
    const type = this.place()?.type;
    return type ? childTypes(type) : [];
  });
  protected readonly accuracyCircle = computed<AccuracyCircle | null>(() => {
    const result = this.gps()?.result;
    if (result) return { lat: result.lat, lng: result.lng, radiusM: result.accuracyM };
    const pin = this.place()?.pin;
    return pin?.accuracyM ? { lat: pin.lat, lng: pin.lng, radiusM: pin.accuracyM } : null;
  });
  /** On the saved pin; for a new boulder, on its crag's pin; otherwise zoomed out. */
  protected readonly start = computed(() => startView(this.place() ?? {}, this.parent()));

  private sampler?: PinSampler;

  constructor() {
    addIcons({ keyOutline, locateOutline });
    void this.mapTiles.source().then((tiles) => this.tiles.set(tiles));
    inject(DestroyRef).onDestroy(() => this.sampler?.cancel());
  }

  async ionViewWillEnter(): Promise<void> {
    this.loadErrors.set([]);
    try {
      const place = await this.api.getLocation(this.id());
      // Without its own pin, a place opens next to its parent's (a boulder by its crag).
      const parent = !place.pin && place.parentId ? await this.api.getLocation(place.parentId).catch(() => null) : null;
      this.parent.set(parent);
      this.place.set(place);
      this.centre.set(this.start().centre);
      this.zoom.set(this.start().zoom);
      if (place.access) {
        this.visibility.set(place.access.visibility);
        this.sensitive.set(place.access.sensitive);
      }
    } catch (error) {
      this.loadErrors.set(errorMessages(error));
    }
  }

  ionViewWillLeave(): void {
    this.sampler?.cancel();
  }

  protected useGps(): void {
    this.sampler?.cancel();
    this.sampler = new PinSampler(this.locationSource, environment.gpsSampling);
    this.sampler.start((state) => {
      this.gps.set(state);
      // Follow the average while measuring, and land on it at the end.
      if (state.result && state.status !== 'failed') {
        const zoom = Math.max(this.mapView()?.zoomLevel() ?? 0, PIN_ZOOM);
        this.mapView()?.jumpTo(state.result, zoom);
        this.centre.set({ lat: state.result.lat, lng: state.result.lng });
      }
    });
  }

  protected finishGps(): void {
    this.sampler?.finish();
  }

  protected moved(position: MapPosition): void {
    this.zoom.set(position.zoom);
    // While measuring, the map follows the GPS; afterwards, moves are by hand.
    if (!this.sampling()) this.centre.set(position.centre);
  }

  protected async save(): Promise<void> {
    const request = this.request();
    if (!request || !this.canSave()) return;
    this.busy.set(true);
    this.errors.set([]);
    try {
      await this.api.setPin(this.id(), request);
      // Back on the map, close up on the pin just saved.
      await this.router.navigate(['/tabs/map'], { queryParams: { show: this.id() } });
    } catch (error) {
      this.errors.set(errorMessages(error));
    } finally {
      this.busy.set(false);
    }
  }

  /** Adds a place inside this one (a sector, boulder, crag…), then opens its pin. */
  protected async addInside(): Promise<void> {
    const texts = this.texts.addInside;
    const types = this.insideTypes();
    const alert = await this.alerts.create({
      header: texts.title,
      inputs: [
        {
          name: 'name',
          type: 'text',
          placeholder: texts.placeholder,
          attributes: { 'data-testid': 'add-inside-name' },
        },
      ],
      // One button per kind of place; Ionic stacks them when there are many.
      buttons: [
        ...types.map((type) => ({
          text: this.typeNames[type],
          role: type,
          htmlAttributes: { 'data-testid': `add-inside-${type}` },
        })),
        { text: texts.cancel, role: 'cancel' },
      ],
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss<{ values: { name?: string } }>();
    const name = data?.values?.name?.trim();
    const type = types.find((candidate) => candidate === role);
    if (!type || !name) return;
    this.errors.set([]);
    try {
      const created = await this.api.createLocation({ name, type, parentId: this.id() });
      await this.router.navigate(['/tabs/map/pin', created.id]);
    } catch (error) {
      this.errors.set(errorMessages(error));
    }
  }

  protected async remove(): Promise<void> {
    const alert = await this.alerts.create({
      message: this.texts.removeConfirm,
      buttons: [
        { text: this.texts.keep, role: 'cancel' },
        { text: this.texts.remove, role: 'destructive' },
      ],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'destructive') return;
    this.busy.set(true);
    this.errors.set([]);
    try {
      await this.api.removePin(this.id());
      await this.router.navigate(['/tabs/map']);
    } catch (error) {
      this.errors.set(errorMessages(error));
    } finally {
      this.busy.set(false);
    }
  }
}
