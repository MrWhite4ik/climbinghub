import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { MAP_TILES_KIND, MapTilesService } from './map-tiles.service';
import { BlankTiles, MapTilerSatellite } from './tile-source';

describe('MapTilesService', () => {
  let http: HttpTestingController;

  function setup(kind: 'maptiler' | 'blank' = 'maptiler'): MapTilesService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: MAP_TILES_KIND, useValue: kind }],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(MapTilesService);
  }

  afterEach(() => http.verify());

  it('uses MapTiler with the key from the local config file', async () => {
    const tiles = setup();
    const loading = tiles.source();
    http.expectOne('assets/config.local.json').flush({ mapTilerKey: 'my-key' });
    const source = await loading;
    expect(source).toBeInstanceOf(MapTilerSatellite);
  });

  it('has no map when the config file is missing', async () => {
    const tiles = setup();
    const loading = tiles.source();
    http.expectOne('assets/config.local.json').flush('', { status: 404, statusText: 'Not Found' });
    expect(await loading).toBeNull();
  });

  it('has no map when the key is empty or not a string', async () => {
    for (const body of [{ mapTilerKey: '  ' }, { mapTilerKey: 42 }, ['nope']]) {
      TestBed.resetTestingModule();
      const tiles = setup();
      const loading = tiles.source();
      http.expectOne('assets/config.local.json').flush(body);
      expect(await loading).toBeNull();
    }
  });

  it('reads the config file only once', async () => {
    const tiles = setup();
    const first = tiles.source();
    const second = tiles.source();
    http.expectOne('assets/config.local.json').flush({ mapTilerKey: 'k' });
    expect(await first).toBe(await second);
  });

  it('uses blank tiles in browser tests, without reading any key', async () => {
    const tiles = setup('blank');
    expect(await tiles.source()).toBeInstanceOf(BlankTiles);
    http.expectNone('assets/config.local.json');
  });
});
