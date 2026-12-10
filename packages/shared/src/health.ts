/** State of one dependency the API relies on (database, file storage, ...). */
export type CheckStatus = 'up' | 'down';

/** Overall state: `degraded` means the API runs but a dependency is down. */
export type HealthStatus = 'ok' | 'degraded';

export type HealthChecks = Record<string, CheckStatus>;

/** Body of `GET /api/health`. */
export interface HealthResponse {
  status: HealthStatus;
  service: string;
  version: string;
  checks: HealthChecks;
  /** ISO 8601 time the check ran. */
  time: string;
}

export function summariseHealth(checks: HealthChecks): HealthStatus {
  return Object.values(checks).every((check) => check === 'up') ? 'ok' : 'degraded';
}
