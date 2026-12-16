import { Component, DestroyRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LOCATION_VISIBILITIES, type LatLng, type LocationDto, type LocationVisibility } from '@climbinghub/shared';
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
import { LogbookApi } from '../../core/logbook-api.service';
import { MapTilesService } from '../../core/map/map-tiles.service';
import type { TileSource } from '../../core/map/tile-source';
import { MapViewComponent, type AccuracyCircle, type MapPosition } from '../../features/map/map-view.component';
import { pinRequest } from '../../features/map/pin-editor.logic';
import { TEXTS } from '../../texts';

/** Close enough to see single boulders. */
const PIN_ZOOM = 19;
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
  protected readonly visibilities = LOCATION_VISIBILITIES;

  protected readonly tiles = signal<TileSource | null | undefined>(undefined);
  protected readonly place = signal<LocationDto | null>(null);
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
  protected readonly accuracyCircle = computed<AccuracyCircle | null>(() => {
    const result = this.gps()?.result;
    if (result) return { lat: result.lat, lng: result.lng, radiusM: result.accuracyM };
    const pin = this.place()?.pin;
    return pin?.accuracyM ? { lat: pin.lat, lng: pin.lng, radiusM: pin.accuracyM } : null;
  });
  /** The map starts on the saved pin, close up; without one, zoomed out. */
  protected readonly start = computed(() => {
    const pin = this.place()?.pin;
    return pin ? { centre: { lat: pin.lat, lng: pin.lng }, zoom: PIN_ZOOM } : { centre: { lat: 46, lng: 10 }, zoom: 3 };
  });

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
      this.place.set(place);
      this.centre.set(this.start().centre);
      this.zoom.set(this.start().zoom);
      if (place.pin) {
        this.visibility.set(place.pin.visibility);
        this.sensitive.set(place.pin.sensitive);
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
      await this.router.navigate(['/tabs/map']);
    } catch (error) {
      this.errors.set(errorMessages(error));
    } finally {
      this.busy.set(false);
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
