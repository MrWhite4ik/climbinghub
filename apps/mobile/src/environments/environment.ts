// `ng build` swaps this file for environment.prod.ts (see angular.json).
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  // Satellite imagery; the key comes from src/assets/config.local.json.
  mapTiles: 'maptiler' as 'maptiler' | 'blank',
  gpsSampling: { durationMs: 25_000, warmUpMs: 3_000 },
};
