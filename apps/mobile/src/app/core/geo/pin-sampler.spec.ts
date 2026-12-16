import type { LocationErrorCode, LocationSource, TimedFix } from './location-source';
import { PinSampler, type SamplerState } from './pin-sampler';

/** A GPS the test drives by hand. */
class FakeSource implements LocationSource {
  watching = false;
  private onFix: (fix: TimedFix) => void = () => undefined;
  private onError: (code: LocationErrorCode) => void = () => undefined;

  watch(onFix: (fix: TimedFix) => void, onError: (code: LocationErrorCode) => void) {
    this.watching = true;
    this.onFix = onFix;
    this.onError = onError;
    return { stop: () => (this.watching = false) };
  }

  emit(lat: number, lng: number, accuracyM: number, timestamp = Date.now()): void {
    this.onFix({ lat, lng, accuracyM, timestamp });
  }

  fail(code: LocationErrorCode): void {
    this.onError(code);
  }
}

describe('PinSampler', () => {
  let source: FakeSource;
  let states: SamplerState[];
  const last = () => states[states.length - 1]!;

  function start(durationMs = 10_000, warmUpMs = 2_000): PinSampler {
    const sampler = new PinSampler(source, { durationMs, warmUpMs });
    sampler.start((state) => states.push(state));
    return sampler;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    source = new FakeSource();
    states = [];
  });

  afterEach(() => vi.useRealTimers());

  it('starts watching and reports that it is sampling', () => {
    start();
    expect(source.watching).toBe(true);
    expect(last()).toMatchObject({ status: 'sampling', elapsedMs: 0, readings: 0, result: null });
  });

  it('averages readings after the warm-up and reports progress live', () => {
    start();
    vi.advanceTimersByTime(3_000);
    source.emit(41.7, 44.8, 4);
    vi.advanceTimersByTime(1_000);
    source.emit(41.7, 44.8, 4);
    expect(last()).toMatchObject({ status: 'sampling', readings: 2 });
    expect(last().result).toMatchObject({ lat: 41.7, lng: 44.8, accuracyM: 4, used: 2 });
    expect(last().elapsedMs).toBe(4_000);
  });

  it('leaves out readings from the warm-up, when later ones came', () => {
    start();
    source.emit(41.9, 44.9, 60); // first fixes are often coarse (Wi-Fi, cell)
    vi.advanceTimersByTime(3_000);
    source.emit(41.7, 44.8, 5);
    expect(last().result).toMatchObject({ lat: 41.7, lng: 44.8, used: 1 });
  });

  it('falls back to warm-up readings when nothing else came', () => {
    start(5_000, 2_000);
    source.emit(41.7, 44.8, 9);
    vi.advanceTimersByTime(5_000);
    expect(last()).toMatchObject({ status: 'done', result: { lat: 41.7, accuracyM: 9 } });
  });

  it('skips a repeated cached reading', () => {
    start(10_000, 0);
    source.emit(41.7, 44.8, 5, 1000);
    source.emit(41.7, 44.8, 5, 1000);
    expect(last().readings).toBe(1);
  });

  it('finishes by itself after the sampling time and stops the GPS', () => {
    start(5_000, 0);
    source.emit(41.7, 44.8, 5);
    vi.advanceTimersByTime(5_000);
    expect(last()).toMatchObject({ status: 'done', elapsedMs: 5_000 });
    expect(source.watching).toBe(false);
    const count = states.length;
    vi.advanceTimersByTime(5_000);
    source.emit(1, 1, 1);
    expect(states).toHaveLength(count);
  });

  it('finishes exactly on time, not on the next countdown tick', () => {
    start(1_500, 0);
    source.emit(41.7, 44.8, 5);
    vi.advanceTimersByTime(1_499);
    expect(last().status).toBe('sampling');
    vi.advanceTimersByTime(1);
    expect(last()).toMatchObject({ status: 'done', elapsedMs: 1_500 });
  });

  it('can be finished early', () => {
    const sampler = start(25_000, 0);
    source.emit(41.7, 44.8, 5);
    sampler.finish();
    expect(last()).toMatchObject({ status: 'done', readings: 1 });
    expect(source.watching).toBe(false);
  });

  it('fails at once when GPS permission is denied', () => {
    start();
    source.fail('denied');
    expect(last()).toMatchObject({ status: 'failed', error: 'denied' });
    expect(source.watching).toBe(false);
  });

  it('keeps going after a timeout, but fails if no reading ever came', () => {
    start(5_000, 0);
    source.fail('timeout');
    expect(last().status).toBe('sampling');
    vi.advanceTimersByTime(5_000);
    expect(last()).toMatchObject({ status: 'failed', error: 'timeout', result: null });
  });

  it('fails as unavailable when the GPS stayed silent', () => {
    start(5_000, 0);
    vi.advanceTimersByTime(5_000);
    expect(last()).toMatchObject({ status: 'failed', error: 'unavailable' });
  });

  it('can be cancelled without a result', () => {
    const sampler = start();
    sampler.cancel();
    expect(source.watching).toBe(false);
    const count = states.length;
    vi.advanceTimersByTime(20_000);
    expect(states).toHaveLength(count);
  });
});
