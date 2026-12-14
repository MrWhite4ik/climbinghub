import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { lastTwelveMonths, type HeatmapDto, type SessionListItemDto } from '@climbinghub/shared';

import { environment } from '../../../environments/environment';
import { deviceTimeZone, todayIn } from '../../core/dates';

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
  describe('heatmap', () => {
    const heatmapUrl = `${environment.apiUrl}/heatmap`;
    const heatmap = (from: string, to: string): HeatmapDto => ({
      from,
      to,
      days: [{ date: '2026-12-06', sessionCount: 1, ascentCount: 7, sendCount: 6, hardestSend: { boulder: 150 } }],
      totals: { climbingDays: 1, ascentCount: 7, sendCount: 6, busiestDay: 7 },
    });

    it('shows the last 12 months up to today, with totals', async () => {
      const { http, fixture, host } = await setup();

      fixture.componentInstance.ionViewWillEnter();
      http.expectOne(`${environment.apiUrl}/sessions`).flush([session]);
      const range = lastTwelveMonths(todayIn(deviceTimeZone()));
      const req = http.expectOne((r) => r.url === heatmapUrl);
      expect(req.request.params.get('from')).toBe(range.from);
      expect(req.request.params.get('to')).toBe(range.to);
      req.flush(heatmap(range.from, range.to));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(text(host.querySelector('[data-testid="heatmap-headline"]'))).toBe('1 climbing day in the last 12 months');
      expect(text(host.querySelector('[data-testid="heatmap-totals"]'))).toBe('7 climbs · 6 sends');
      http.verify();
    });

    it('switches to a calendar year', async () => {
      const { http, fixture, host } = await setup();
      fixture.componentInstance.ionViewWillEnter();
      http.expectOne(`${environment.apiUrl}/sessions`).flush([session]);
      http.expectOne((r) => r.url === heatmapUrl).flush(heatmap('2025-12-15', '2026-12-14'));
      await fixture.whenStable();

      (fixture.componentInstance as unknown as { onPeriodChange(v: unknown): void }).onPeriodChange(2026);
      const req = http.expectOne((r) => r.url === heatmapUrl);
      expect(req.request.params.get('from')).toBe('2026-01-01');
      expect(req.request.params.get('to')).toBe('2026-12-31');
      req.flush(heatmap('2026-01-01', '2026-12-31'));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(text(host.querySelector('[data-testid="heatmap-headline"]'))).toBe('1 climbing day in 2026');
    });
  });
  describe('opening a heatmap day', () => {
    async function withSessions(list: SessionListItemDto[]) {
      const { http, fixture } = await setup();
      fixture.componentInstance.ionViewWillEnter();
      http.expectOne(`${environment.apiUrl}/sessions`).flush(list);
      http.match((r) => r.url === `${environment.apiUrl}/heatmap`);
      await fixture.whenStable();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const open = (date: string) =>
        (fixture.componentInstance as unknown as { openDay(d: string): void }).openDay(date);
      return { navigate, open };
    }

    it('goes straight to the session when the day has one', async () => {
      const { navigate, open } = await withSessions([session]);

      open('2026-12-06');

      expect(navigate).toHaveBeenCalledWith(['/tabs/log/sessions', 's1']);
    });

    it('shows the day when it has several sessions', async () => {
      const { navigate, open } = await withSessions([session, { ...session, id: 's2' }]);

      open('2026-12-06');

      expect(navigate).toHaveBeenCalledWith(['/tabs/log/days', '2026-12-06']);
    });
  });
});
