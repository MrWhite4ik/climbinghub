import { BrowserLocationSource } from './browser-location-source';
import type { LocationErrorCode, TimedFix } from './location-source';

/** A stand-in for `navigator.geolocation` that the test drives by hand. */
function fakeGeolocation() {
  let success: PositionCallback = () => undefined;
  let failure: PositionErrorCallback = () => undefined;
  const geolocation = {
    watchPosition: vi.fn((onSuccess: PositionCallback, onError: PositionErrorCallback) => {
      success = onSuccess;
      failure = onError;
      return 7;
    }),
    clearWatch: vi.fn(),
    getCurrentPosition: vi.fn(),
  };
  return {
    geolocation: geolocation as unknown as Geolocation,
    mock: geolocation,
    emit: (latitude: number, longitude: number, accuracy: number, timestamp: number) =>
      success({ coords: { latitude, longitude, accuracy }, timestamp } as GeolocationPosition),
    fail: (code: number) => failure({ code } as GeolocationPositionError),
  };
}

describe('BrowserLocationSource', () => {
  it('asks for fresh, high-accuracy readings', () => {
    const fake = fakeGeolocation();
    new BrowserLocationSource(fake.geolocation).watch(vi.fn(), vi.fn());
    expect(fake.mock.watchPosition).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 30_000,
    });
  });

  it('passes readings on as lat, lng, accuracy (the browser already reports a 95% radius)', () => {
    const fake = fakeGeolocation();
    const fixes: TimedFix[] = [];
    new BrowserLocationSource(fake.geolocation).watch((fix) => fixes.push(fix), vi.fn());
    fake.emit(41.71, 44.8, 6.5, 1000);
    expect(fixes).toEqual([{ lat: 41.71, lng: 44.8, accuracyM: 6.5, timestamp: 1000 }]);
  });

  it('names the errors', () => {
    const fake = fakeGeolocation();
    const errors: LocationErrorCode[] = [];
    new BrowserLocationSource(fake.geolocation).watch(vi.fn(), (code) => errors.push(code));
    fake.fail(1);
    fake.fail(2);
    fake.fail(3);
    expect(errors).toEqual(['denied', 'unavailable', 'timeout']);
  });

  it('stops watching', () => {
    const fake = fakeGeolocation();
    new BrowserLocationSource(fake.geolocation).watch(vi.fn(), vi.fn()).stop();
    expect(fake.mock.clearWatch).toHaveBeenCalledWith(7);
  });

  it('reports a browser without GPS', () => {
    const onError = vi.fn();
    new BrowserLocationSource(undefined).watch(vi.fn(), onError).stop();
    expect(onError).toHaveBeenCalledWith('unsupported');
  });
});
