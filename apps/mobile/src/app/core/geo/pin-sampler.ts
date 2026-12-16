import { averageFixes, type AveragedFix, type GeoFix } from '@climbinghub/shared';

import type { LocationErrorCode, LocationSource, LocationWatcher, TimedFix } from './location-source';

export interface SamplerOptions {
  /** How long to collect readings. 20–30 s while standing at the boulder. */
  durationMs: number;
  /** Readings from the first moments are often coarse (Wi-Fi, cell towers). */
  warmUpMs: number;
}

export type SamplerStatus = 'sampling' | 'done' | 'failed';

export interface SamplerState {
  status: SamplerStatus;
  elapsedMs: number;
  durationMs: number;
  /** Readings received so far (repeats left out). */
  readings: number;
  /** The averaged position so far; null until a reading came. */
  result: AveragedFix | null;
  error?: LocationErrorCode;
}

/** Errors that end sampling at once; others (a timeout) may still recover. */
const FATAL: readonly LocationErrorCode[] = ['denied', 'unsupported'];
const TICK_MS = 1_000;

/**
 * Collects GPS readings for a while and averages them into one position
 * (`averageFixes()` in `packages/shared` does the maths).
 *
 * A class because it has state over time: started, readings coming in, a
 * countdown, finished early or by itself. Readings from the warm-up are
 * only used when nothing better came. One sampler per sampling run.
 */
export class PinSampler {
  private readonly warmUp: GeoFix[] = [];
  private readonly fixes: GeoFix[] = [];
  private lastTimestamp?: number;
  private lastError?: LocationErrorCode;
  private startedAt = 0;
  private finished = false;
  private watcher?: LocationWatcher;
  private ticker?: ReturnType<typeof setInterval>;
  private deadline?: ReturnType<typeof setTimeout>;
  private listener: (state: SamplerState) => void = () => undefined;

  constructor(
    private readonly source: LocationSource,
    private readonly options: SamplerOptions,
  ) {}

  start(listener: (state: SamplerState) => void): void {
    this.listener = listener;
    this.startedAt = Date.now();
    this.emit('sampling');
    // The countdown ticks every second; the end comes exactly on time.
    this.ticker = setInterval(() => this.emit('sampling'), TICK_MS);
    this.deadline = setTimeout(() => this.finish(), this.options.durationMs);
    const watcher = this.source.watch(
      (fix) => this.add(fix),
      (code) => this.fail(code),
    );
    // The source may already have failed while starting (no GPS at all).
    if (this.finished) watcher.stop();
    else this.watcher = watcher;
  }

  /** Stops now and keeps what was collected. */
  finish(): void {
    if (this.finished) return;
    const result = this.result();
    if (result) this.stop('done');
    else this.stop('failed', this.lastError ?? 'unavailable');
  }

  /** Stops without a result, e.g. when the screen closes. */
  cancel(): void {
    this.stop();
  }

  private add(fix: TimedFix): void {
    if (this.finished || fix.timestamp === this.lastTimestamp) return;
    this.lastTimestamp = fix.timestamp;
    const reading = { lat: fix.lat, lng: fix.lng, accuracyM: fix.accuracyM };
    (this.elapsed() < this.options.warmUpMs ? this.warmUp : this.fixes).push(reading);
    this.emit('sampling');
  }

  private fail(code: LocationErrorCode): void {
    if (this.finished) return;
    this.lastError = code;
    if (FATAL.includes(code)) this.stop('failed', code);
    else this.emit('sampling');
  }

  private stop(status?: Exclude<SamplerStatus, 'sampling'>, error?: LocationErrorCode): void {
    if (this.finished) return;
    this.finished = true;
    clearInterval(this.ticker);
    clearTimeout(this.deadline);
    this.watcher?.stop();
    if (status) this.emit(status, error);
  }

  private result(): AveragedFix | null {
    return averageFixes(this.fixes.length > 0 ? this.fixes : this.warmUp);
  }

  private elapsed(): number {
    return Date.now() - this.startedAt;
  }

  private emit(status: SamplerStatus, error?: LocationErrorCode): void {
    this.listener({
      status,
      elapsedMs: Math.min(this.elapsed(), this.options.durationMs),
      durationMs: this.options.durationMs,
      readings: this.warmUp.length + this.fixes.length,
      result: this.result(),
      ...(error && { error }),
    });
  }
}
