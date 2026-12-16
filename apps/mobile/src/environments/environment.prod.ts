export const environment = {
  production: true,
  // Set when the API is deployed (roadmap phase 9).
  apiUrl: '/api',
  // Satellite imagery; the key comes from src/assets/config.local.json.
  mapTiles: 'maptiler' as 'maptiler' | 'blank',
  gpsSampling: { durationMs: 25_000, warmUpMs: 3_000 },
};
