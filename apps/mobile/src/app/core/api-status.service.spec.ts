import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { HealthResponse } from '@climbinghub/shared';

import { environment } from '../../environments/environment';

import { ApiStatusService } from './api-status.service';

const healthUrl = `${environment.apiUrl}/health`;

function health(status: HealthResponse['status']): HealthResponse {
  return {
    status,
    service: 'climbinghub-api',
    version: 'test',
    checks: { database: status === 'ok' ? 'up' : 'down' },
    time: '2026-12-10T10:00:00.000Z',
  };
}

describe('ApiStatusService', () => {
  let service: ApiStatusService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ApiStatusService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('is loading while the request is in flight', () => {
    service.refresh();
    expect(service.state()).toBe('loading');
    http.expectOne(healthUrl).flush(health('ok'));
  });

  it('takes the status the API reports', () => {
    service.refresh();
    http.expectOne(healthUrl).flush(health('degraded'));
    expect(service.state()).toBe('degraded');
  });

  it('is offline when the API cannot be reached', () => {
    service.refresh();
    http.expectOne(healthUrl).error(new ProgressEvent('error'));
    expect(service.state()).toBe('offline');
  });
});
