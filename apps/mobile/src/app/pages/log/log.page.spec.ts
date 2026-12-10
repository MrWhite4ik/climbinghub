import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';

import { LogPage } from './log.page';

describe('LogPage', () => {
  it('checks the API and shows its status', async () => {
    await TestBed.configureTestingModule({
      imports: [LogPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);

    const fixture = TestBed.createComponent(LogPage);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/health`).error(new ProgressEvent('error'));
    await fixture.whenStable();

    const status = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="api-status"]');
    expect(status?.textContent).toContain('Server: offline');
    http.verify();
  });
});
