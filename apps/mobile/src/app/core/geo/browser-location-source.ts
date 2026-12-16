import type { LocationErrorCode, LocationSource, LocationWatcher, TimedFix } from './location-source';

/** `GeolocationPositionError` codes. */
const ERRORS: Record<number, LocationErrorCode> = { 1: 'denied', 2: 'unavailable', 3: 'timeout' };

/**
 * `LocationSource` for the browser (W3C Geolocation). Its accuracy is
 * already a 95% radius, so readings pass through unchanged.
 */
export class BrowserLocationSource implements LocationSource {
  constructor(private readonly geolocation: Geolocation | undefined = globalThis.navigator?.geolocation) {}

  watch(onFix: (fix: TimedFix) => void, onError: (code: LocationErrorCode) => void): LocationWatcher {
    const geolocation = this.geolocation;
    if (!geolocation) {
      onError('unsupported');
      return { stop: () => undefined };
    }
    const id = geolocation.watchPosition(
      (position) =>
        onFix({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyM: position.coords.accuracy,
          timestamp: position.timestamp,
        }),
      (error) => onError(ERRORS[error.code] ?? 'unavailable'),
      // Fresh readings only: a cached position from before is no use for a pin.
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
    );
    return { stop: () => geolocation.clearWatch(id) };
  }
}
