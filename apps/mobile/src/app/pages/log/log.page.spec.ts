import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SessionListItemDto } from '@climbinghub/shared';

import { environment } from '../../../environments/environment';

import { LogPage } from './log.page';

/** Ionic patches `textContent` on some components, so read the rendered markup. */
function text(element: Element | null): string {
  return (element?.innerHTML ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const session: SessionListItemDto = {
  id: 's1',
  date: '2026-12-06',
  timeZone: 'Europe/Paris',
  location: { id: 'l1', name: 'Bas Cuvier', type: 'crag' },
  summary: { ascentCount: 7, sendCount: 6, hardestSend: { boulder: 150 } },
};

describe('LogPage', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [LogPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LogPage);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/health`).error(new ProgressEvent('error'));
    return { http, fixture, host: fixture.nativeElement as HTMLElement };
  }

  it('checks the API and shows its status', async () => {
    const { http, fixture, host } = await setup();
    await fixture.whenStable();

    expect(text(host.querySelector('[data-testid="api-status"]'))).toContain('Server: offline');
    http.verify();
  });

  it('lists sessions with a summary line', async () => {
    const { http, fixture, host } = await setup();

    fixture.componentInstance.ionViewWillEnter();
    http.expectOne(`${environment.apiUrl}/sessions`).flush([session]);
    await fixture.whenStable();
    fixture.detectChanges();

    const item = text(host.querySelector('[data-testid="session-item"]'));
    expect(item).toContain('Sun 6 Dec 2026');
    expect(item).toContain('Bas Cuvier');
    expect(item).toContain('7 climbs · 6 sends · hardest 7C');
  });

  it('invites you to log a first session when there are none', async () => {
    const { http, fixture, host } = await setup();

    fixture.componentInstance.ionViewWillEnter();
    http.expectOne(`${environment.apiUrl}/sessions`).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text(host.querySelector('[data-testid="session-list-empty"]'))).toContain('No sessions yet');
  });
});
