import { InjectionToken } from '@angular/core';
import type { GeoFix } from '@climbinghub/shared';

import { BrowserLocationSource } from './browser-location-source';

/** A GPS reading with the time it was taken (ms since 1970). Accuracy is a 95% radius. */
export interface TimedFix extends GeoFix {
  timestamp: number;
}

export type LocationErrorCode = 'denied' | 'unavailable' | 'timeout' | 'unsupported';

export interface LocationWatcher {
  stop(): void;
}

/**
 * Where GPS readings come from.
 *
 * Pattern: Adapter. Each platform's location API is wrapped behind this one
 * interface, so the rest of the app never touches it. The browser adapter
 * is the only one for now; a Capacitor adapter for the native apps comes
 * with phase 9 and must convert Android's 68% accuracy to a 95% radius
 * (about ×1.6, see `docs/DECISIONS.md`). Tests use a fake.
 */
export interface LocationSource {
  watch(onFix: (fix: TimedFix) => void, onError: (code: LocationErrorCode) => void): LocationWatcher;
}

export const LOCATION_SOURCE = new InjectionToken<LocationSource>('LocationSource', {
  providedIn: 'root',
  factory: () => new BrowserLocationSource(),
});
