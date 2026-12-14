import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SessionDto } from '@climbinghub/shared';

import { environment } from '../../../environments/environment';

import { DayPage } from './day.page';

/** Ionic patches `textContent` on some components, so read the rendered markup. */
function text(element: Element | null): string {
  return (element?.innerHTML ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const session = (
  id: string,
  name: string,
  type: 'crag' | 'gym',
  climbs: number,
  sends: number,
  hardest: number,
): SessionDto => ({
  id,
  date: '2026-12-06',
  timeZone: 'Europe/Paris',
  location: { id: `l-${id}`, name, type },
  summary: { ascentCount: climbs, sendCount: sends, hardestSend: { boulder: hardest } },
  ascents: [],
});

describe('DayPage', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [DayPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DayPage);
    fixture.componentRef.setInput('date', '2026-12-06');
    fixture.detectChanges();
    return { http, fixture, host: fixture.nativeElement as HTMLElement };
  }

  it('shows the day’s totals and every session on it', async () => {
    const { http, fixture, host } = await setup();

    http
      .expectOne(`${environment.apiUrl}/days/2026-12-06`)
      .flush([session('a', 'Bas Cuvier', 'crag', 5, 4, 150), session('b', 'Vertical Gym', 'gym', 3, 2, 130)]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text(host.querySelector('[data-testid="day-title"]'))).toBe('Sunday 6 December 2026');
    expect(text(host.querySelector('[data-testid="day-summary"]'))).toBe('8 climbs · 6 sends · hardest 7C');
    const items = host.querySelectorAll('[data-testid="day-session"]');
    expect(items).toHaveLength(2);
    expect(text(items[0]!)).toContain('Bas Cuvier');
    expect(text(items[1]!)).toContain('3 climbs · 2 sends · hardest 7B');
    http.verify();
  });

  it('says so when nothing was logged that day', async () => {
    const { http, fixture, host } = await setup();

    http.expectOne(`${environment.apiUrl}/days/2026-12-06`).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text(host.querySelector('[data-testid="day-empty"]'))).toContain('No climbing on this day');
  });
});
