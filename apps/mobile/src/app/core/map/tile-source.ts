import type { StyleSpecification } from 'maplibre-gl';

/**
 * Where the map's imagery comes from.
 *
 * Pattern: Strategy. The map takes any `TileSource`, so MapTiler can be
 * swapped for another provider where its imagery is better (see "Maps" in
 * `docs/DECISIONS.md`), and browser tests use blank tiles that never touch
 * the network.
 */
export interface TileSource {
  /** Deepest zoom the map allows (past the imagery's own, tiles are enlarged). */
  readonly maxZoom: number;
  style(): StyleSpecification;
}

/** MapTiler satellite imagery (`satellite-v2`), detailed enough for single boulders. */
export class MapTilerSatellite implements TileSource {
  readonly maxZoom = 22;

  constructor(
    private readonly key: string,
    private readonly pixelRatio = globalThis.devicePixelRatio ?? 1,
  ) {}

  style(): StyleSpecification {
    return {
      version: 8,
      sources: {
        satellite: {
          type: 'raster',
          // TileJSON: tile URLs, zoom range and the attribution MapTiler requires.
          url: `https://api.maptiler.com/tiles/satellite-v2/tiles.json?key=${encodeURIComponent(this.key)}`,
          // 512 px tiles at half size give sharp imagery on high-density screens.
          tileSize: this.pixelRatio >= 2 ? 256 : 512,
        },
      },
      layers: [{ id: 'satellite', type: 'raster', source: 'satellite' }],
    };
  }
}

/** A plain background: for browser tests, so they never call a tile provider. */
export class BlankTiles implements TileSource {
  readonly maxZoom = 22;

  style(): StyleSpecification {
    return {
      version: 8,
      sources: {},
      layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#dfe3e0' } }],
    };
  }
}
