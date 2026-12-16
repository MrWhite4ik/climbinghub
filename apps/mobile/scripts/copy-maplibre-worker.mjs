// Copies MapLibre's web worker into the app's assets, where the map loads it
// from (setWorkerUrl in map-view.component.ts). Angular only serves assets
// from inside the app folder, and npm keeps maplibre-gl at the repo root.
// Runs before `npm start` and `npm run build`; the copy is git-ignored.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const source = require.resolve('maplibre-gl/dist/maplibre-gl-worker.mjs');
const target = join(import.meta.dirname, '..', 'src', 'assets', 'maplibre', 'maplibre-gl-worker.mjs');

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
