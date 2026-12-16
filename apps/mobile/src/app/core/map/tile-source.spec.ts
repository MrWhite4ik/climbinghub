import { BlankTiles, MapTilerSatellite } from './tile-source';

describe('MapTilerSatellite', () => {
  it('loads MapTiler satellite imagery with the key', () => {
    const style = new MapTilerSatellite('abc 123', 1).style();
    expect(style.sources['satellite']).toEqual({
      type: 'raster',
      url: 'https://api.maptiler.com/tiles/satellite-v2/tiles.json?key=abc%20123',
      tileSize: 512,
    });
    expect(style.layers).toEqual([{ id: 'satellite', type: 'raster', source: 'satellite' }]);
  });

  it('draws 512 px tiles at half size on sharp screens', () => {
    const source = new MapTilerSatellite('k', 2).style().sources['satellite'];
    expect(source).toMatchObject({ tileSize: 256 });
  });

  it('allows zooming in to single boulders', () => {
    expect(new MapTilerSatellite('k', 1).maxZoom).toBe(22);
  });
});

describe('BlankTiles', () => {
  it('draws only a background and loads nothing from the network', () => {
    const style = new BlankTiles().style();
    expect(style.sources).toEqual({});
    expect(style.layers).toEqual([expect.objectContaining({ type: 'background' })]);
  });
});
