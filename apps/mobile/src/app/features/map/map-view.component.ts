import {
  Component,
  afterNextRender,
  effect,
  input,
  output,
  signal,
  viewChild,
  type ElementRef,
  type OnDestroy,
} from '@angular/core';
import { circlePolygon, type LatLng, type LocationType } from '@climbinghub/shared';
import type { FeatureCollection } from 'geojson';
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  AttributionControl,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';

import type { TileSource } from '../../core/map/tile-source';
import { PLACE_ICONS } from '../../core/place-icons';

import { layoutMarkers } from './marker-layout.logic';

// MapLibre's worker is copied into the assets before start and build
// (apps/mobile/scripts/copy-maplibre-worker.mjs).
setWorkerUrl('assets/maplibre/maplibre-gl-worker.mjs');

export interface MapMarker {
  id: string;
  name: string;
  type: LocationType;
  lat: number;
  lng: number;
}

/** Where the map is after a move. */
export interface MapPosition {
  centre: LatLng;
  zoom: number;
}

export interface AccuracyCircle {
  lat: number;
  lng: number;
  radiusM: number;
}

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Bigger badges for bigger places, so the hierarchy shows on the map. */
const MARKER_SIZE: Record<LocationType, 'large' | 'medium' | 'small'> = {
  area: 'large',
  crag: 'large',
  gym: 'large',
  board: 'large',
  sector: 'medium',
  boulder: 'small',
  wall: 'small',
};

/** Bigger places are tidied first, so they keep their name, and drawn on top. */
const RANK = { large: 0, medium: 1, small: 2 } as const;

interface ShownMarker {
  place: MapMarker;
  marker: Marker;
  element: HTMLButtonElement;
  name: HTMLElement;
  badge: HTMLElement;
  count: HTMLElement;
}

/**
 * A satellite map. The only component that talks to MapLibre.
 *
 * Pattern: Adapter. Pages give it plain data (markers, an accuracy circle,
 * a crosshair) and get plain events back (the centre after a move, a
 * marker picked), so MapLibre stays in one place and the tile provider in
 * the `TileSource` strategy.
 */
@Component({
  selector: 'app-map-view',
  template: `
    <div #container class="map" role="region" [attr.aria-label]="label()" data-testid="map"></div>
    @if (crosshair()) {
      <div class="crosshair" aria-hidden="true"></div>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
    }
    .map {
      position: absolute;
      inset: 0;
    }
    .crosshair {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 44px;
      height: 44px;
      transform: translate(-50%, -50%);
      pointer-events: none;
      background:
        linear-gradient(#fff, #fff) center / 2px 100% no-repeat,
        linear-gradient(#fff, #fff) center / 100% 2px no-repeat;
      filter: drop-shadow(0 0 1.5px rgb(0 0 0 / 90%));
    }
  `,
})
export class MapViewComponent implements OnDestroy {
  readonly tiles = input.required<TileSource>();
  /** What the map shows, for screen readers. */
  readonly label = input.required<string>();
  readonly center = input<LatLng>({ lat: 46, lng: 10 });
  readonly zoom = input(3);
  readonly markers = input<MapMarker[]>([]);
  /** A marker's name for screen readers; `hidden` is how many places are folded into it. */
  readonly markerLabel = input<(name: string, hidden: number) => string>((name) => name);
  readonly accuracy = input<AccuracyCircle | null>(null);
  /** A fixed crosshair in the middle: the map moves under it to place a pin. */
  readonly crosshair = input(false);

  /** The centre and zoom after the map stopped moving. */
  readonly moved = output<MapPosition>();
  readonly markerSelected = output<string>();
  /** Tiles could not load (wrong key, origin not allowed, offline). */
  readonly tilesFailed = output<void>();

  private readonly container = viewChild.required<ElementRef<HTMLElement>>('container');
  private readonly ready = signal(false);
  private map?: MapLibreMap;
  private shown: ShownMarker[] = [];
  private layoutFrame?: number;
  private tilesFailedOnce = false;

  constructor() {
    afterNextRender(() => this.create());
    effect(() => this.drawMarkers(this.markers(), this.ready()));
    effect(() => this.drawAccuracy(this.accuracy(), this.ready()));
  }

  /** The map's current centre. */
  centre(): LatLng | null {
    const centre = this.map?.getCenter();
    return centre ? { lat: centre.lat, lng: centre.lng } : null;
  }

  zoomLevel(): number | null {
    return this.map?.getZoom() ?? null;
  }

  /** Moves the map to a point, no animation (so the crosshair sits exactly on it). */
  jumpTo(point: LatLng, zoom?: number): void {
    this.map?.jumpTo({ center: [point.lng, point.lat], ...(zoom !== undefined && { zoom }) });
  }

  /** Shows every point; one point is shown close up. */
  fitTo(points: readonly LatLng[]): void {
    if (!this.map || points.length === 0) return;
    if (points.length === 1) {
      this.jumpTo(points[0]!, 16);
      return;
    }
    const bounds = new LngLatBounds();
    for (const point of points) bounds.extend([point.lng, point.lat]);
    this.map.fitBounds(bounds, { padding: 64, maxZoom: 17, animate: false });
  }

  ngOnDestroy(): void {
    if (this.layoutFrame !== undefined) cancelAnimationFrame(this.layoutFrame);
    this.map?.remove();
  }

  private create(): void {
    const tiles = this.tiles();
    const map = new MapLibreMap({
      container: this.container().nativeElement,
      style: tiles.style(),
      center: [this.center().lng, this.center().lat],
      zoom: this.zoom(),
      maxZoom: tiles.maxZoom,
      // Added below, bottom-left: buttons sit bottom-right and must not cover it.
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    map.on('load', () => {
      map.addSource('accuracy', { type: 'geojson', data: EMPTY });
      map.addLayer({
        id: 'accuracy-fill',
        type: 'fill',
        source: 'accuracy',
        paint: { 'fill-color': '#2f9e5b', 'fill-opacity': 0.18 },
      });
      map.addLayer({
        id: 'accuracy-line',
        type: 'line',
        source: 'accuracy',
        paint: { 'line-color': '#ffffff', 'line-width': 1.5 },
      });
      this.ready.set(true);
    });
    // Markers move with the map; tidy them once they have moved this frame.
    map.on('move', () => this.scheduleLayout());
    map.on('resize', () => this.scheduleLayout());
    map.on('moveend', () => {
      const centre = map.getCenter();
      this.moved.emit({ centre: { lat: centre.lat, lng: centre.lng }, zoom: map.getZoom() });
    });
    map.on('error', (event) => {
      // Report a failing tile source once; MapLibre retries on its own.
      if ('sourceId' in event && !this.tilesFailedOnce) {
        this.tilesFailedOnce = true;
        this.tilesFailed.emit();
      }
    });
    this.map = map;
  }

  private drawMarkers(markers: readonly MapMarker[], ready: boolean): void {
    if (!ready || !this.map) return;
    for (const shown of this.shown) shown.marker.remove();
    const label = this.markerLabel();
    this.shown = markers.map((place) => {
      const size = MARKER_SIZE[place.type];
      // A real button: reachable with the keyboard and named for screen readers.
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `ch-map-marker ch-map-marker--${size}`;
      element.setAttribute('aria-label', label(place.name, 0));
      element.dataset['testid'] = `marker-${place.id}`;
      element.dataset['type'] = place.type;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = place.name;
      // The place's own icon in a badge; our SVG strings, not user input.
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = PLACE_ICONS[place.type];
      // How many places nearby are folded into this one, e.g. "+3".
      const count = document.createElement('span');
      count.className = 'count';
      badge.append(count);
      element.append(name, badge);
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        this.markerSelected.emit(place.id);
      });
      const marker = new Marker({ element, anchor: 'bottom' }).setLngLat([place.lng, place.lat]).addTo(this.map!);
      // Set after addTo, which would otherwise keep MapLibre's own z-index.
      marker.getElement().style.zIndex = String(3 - RANK[size]);
      return { place, marker, element, name, badge, count };
    });
    this.scheduleLayout();
  }

  /** One tidy per animation frame, however often the map moved. */
  private scheduleLayout(): void {
    if (this.layoutFrame !== undefined) return;
    this.layoutFrame = requestAnimationFrame(() => {
      this.layoutFrame = undefined;
      this.layout();
    });
  }

  /**
   * Hides what would overlap: a smaller place's name, or a whole marker that
   * sits on a bigger one (folded into it, which shows "+n"). Measured on
   * screen; hidden parts keep their size, so they can be measured too.
   */
  private layout(): void {
    const label = this.markerLabel();
    const layout = layoutMarkers(
      this.shown.map(({ place, badge, name }) => ({
        id: place.id,
        rank: RANK[MARKER_SIZE[place.type]],
        badge: badge.getBoundingClientRect(),
        name: name.getBoundingClientRect(),
      })),
    );
    for (const { place, element, count } of this.shown) {
      const { shown, showName, folded } = layout.get(place.id)!;
      element.classList.toggle('ch-map-marker--folded', !shown);
      element.classList.toggle('ch-map-marker--no-name', !showName);
      element.dataset['folded'] = String(folded);
      count.textContent = folded > 0 ? `+${folded}` : '';
      element.setAttribute('aria-label', label(place.name, folded));
    }
  }

  private drawAccuracy(circle: AccuracyCircle | null, ready: boolean): void {
    if (!ready || !this.map) return;
    const source = this.map.getSource<GeoJSONSource>('accuracy');
    source?.setData(
      circle
        ? {
            type: 'Feature',
            properties: {},
            geometry: { type: 'Polygon', coordinates: [circlePolygon(circle, circle.radiusM)] },
          }
        : EMPTY,
    );
  }
}
