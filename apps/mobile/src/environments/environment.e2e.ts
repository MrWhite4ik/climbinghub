// Browser tests: a separate API (port 3100) with an in-memory database.
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3100/api',
  // Blank tiles: browser tests never call MapTiler. Short GPS sampling.
  mapTiles: 'blank' as 'maptiler' | 'blank',
  gpsSampling: { durationMs: 1_500, warmUpMs: 0 },
};
