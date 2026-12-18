import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LOCATION_TYPES, isPinnable, type LocationDto, type LocationType } from '@climbinghub/shared';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, keyOutline, locationOutline } from 'ionicons/icons';

import { errorMessages } from '../../core/api-errors';
import { LogbookApi } from '../../core/logbook-api.service';
import { MapTilesService } from '../../core/map/map-tiles.service';
import type { TileSource } from '../../core/map/tile-source';
import { LocationPickerComponent } from '../../features/locations/location-picker.component';
import { MapViewComponent, type MapMarker } from '../../features/map/map-view.component';
import { TEXTS } from '../../texts';

/** Close enough to tell boulders apart. */
const CLOSE_UP_ZOOM = 17;

/** Every pinned place the climber may see, on satellite imagery. */
@Component({
  selector: 'app-map',
  templateUrl: 'map.page.html',
  styleUrl: 'map.page.scss',
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonModal,
    IonTitle,
    IonToolbar,
    LocationPickerComponent,
    MapViewComponent,
  ],
})
export class MapPage {
  private readonly api = inject(LogbookApi);
  private readonly router = inject(Router);
  private readonly mapTiles = inject(MapTilesService);
  private readonly mapView = viewChild(MapViewComponent);
  protected readonly texts = TEXTS.map;
  /** Everything with a spot on the map; training boards have none. */
  protected readonly pinnableTypes = LOCATION_TYPES.filter(isPinnable);
  protected readonly createTypes: readonly LocationType[] = ['crag', 'area', 'gym'];
  /** host:port, the format MapTiler's allowed origins use. */
  protected readonly origin = globalThis.location?.host ?? '';

  /** undefined while loading, null when no MapTiler key is set up. */
  protected readonly tiles = signal<TileSource | null | undefined>(undefined);
  protected readonly places = signal<LocationDto[] | null>(null);
  protected readonly errors = signal<string[]>([]);
  protected readonly tilesFailed = signal(false);
  protected readonly choosing = signal(false);
  /** The place picked in the picker, opened once the picker has closed. */
  private picked?: string;
  protected readonly markers = computed<MapMarker[]>(() =>
    (this.places() ?? []).flatMap((place) =>
      place.pin ? [{ id: place.id, name: place.name, type: place.type, lat: place.pin.lat, lng: place.pin.lng }] : [],
    ),
  );

  constructor() {
    addIcons({ add, keyOutline, locationOutline });
    void this.mapTiles.source().then((tiles) => this.tiles.set(tiles));
  }

  /**
   * Reloads every time the tab opens, so a pin saved a moment ago shows up.
   * With `?show=<id>` (after saving a pin) it opens close up on that place;
   * otherwise it fits every place.
   */
  ionViewWillEnter(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.errors.set([]);
    try {
      this.places.set(await this.api.pinnedLocations());
      const show = this.router.parseUrl(this.router.url).queryParamMap.get('show');
      const shown = this.markers().find((marker) => marker.id === show);
      // The map may still be starting; it moves once it exists.
      setTimeout(() => (shown ? this.mapView()?.jumpTo(shown, CLOSE_UP_ZOOM) : this.mapView()?.fitTo(this.markers())));
    } catch (error) {
      this.errors.set(errorMessages(error));
    }
  }

  protected open(id: string): void {
    void this.router.navigate(['/tabs/map/pin', id]);
  }

  protected pick(place: LocationDto): void {
    this.picked = place.id;
    this.choosing.set(false);
  }

  /**
   * Opens the picked place only after the picker has fully closed: navigating
   * while it is still closing leaves it stuck over the next page, because
   * this page stops updating once it is left.
   */
  protected pickerClosed(): void {
    this.choosing.set(false);
    const id = this.picked;
    this.picked = undefined;
    if (id) this.open(id);
  }
}
