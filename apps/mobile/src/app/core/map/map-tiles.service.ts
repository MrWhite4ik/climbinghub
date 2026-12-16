import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';

import { BlankTiles, MapTilerSatellite, type TileSource } from './tile-source';

export type MapTilesKind = 'maptiler' | 'blank';

export const MAP_TILES_KIND = new InjectionToken<MapTilesKind>('MapTilesKind', {
  providedIn: 'root',
  factory: () => environment.mapTiles,
});

/**
 * Local settings that never go into git (see `.gitignore`), e.g.
 * `{ "mapTilerKey": "…" }`. Copy `config.local.example.json` to start.
 */
const LOCAL_CONFIG = 'assets/config.local.json';

/** Picks the map's `TileSource`: MapTiler with the local key, or blank tiles in browser tests. */
@Injectable({ providedIn: 'root' })
export class MapTilesService {
  private readonly http = inject(HttpClient);
  private readonly kind = inject(MAP_TILES_KIND);
  private loading?: Promise<TileSource | null>;

  /** The tile source, or null when no MapTiler key is set up. */
  source(): Promise<TileSource | null> {
    return (this.loading ??= this.load());
  }

  private async load(): Promise<TileSource | null> {
    if (this.kind === 'blank') return new BlankTiles();
    try {
      const key = mapTilerKey(await firstValueFrom(this.http.get<unknown>(LOCAL_CONFIG)));
      return key ? new MapTilerSatellite(key) : null;
    } catch {
      return null;
    }
  }
}

function mapTilerKey(config: unknown): string | null {
  if (typeof config !== 'object' || config === null || !('mapTilerKey' in config)) return null;
  const key = config.mapTilerKey;
  return typeof key === 'string' && key.trim() ? key.trim() : null;
}
