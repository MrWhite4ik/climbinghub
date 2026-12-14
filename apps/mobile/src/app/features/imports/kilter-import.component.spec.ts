import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { KILTER_COLUMNS } from '@climbinghub/shared';

import { environment } from '../../../environments/environment';

import { KilterImportComponent } from './kilter-import.component';

/** Ionic patches `textContent` on some components, so read the rendered markup. */
function text(element: Element | null): string {
  return (element?.innerHTML ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// A made-up logbook in BoardLib's format.
const LOGBOOK = [
  KILTER_COLUMNS.join(','),
  'kilter,40,Pebble Pusher,2026-05-01 19:00:00,,6B+/V4,,1,,1,1,False,True,',
  'kilter,40,Crimp Lord,2026-05-01 19:20:00,,7A/V6,,4,,1,4,False,True,',
  'kilter,40,Pebble Pusher,2026-05-08 18:00:00,,6B+/V4,,1,,1,1,True,True,',
  'kilter,40,Pebble Pusher,2026-05-08 18:00:30,,6B+/V4,,1,,1,1,True,True,',
  'kilter,40,Odd One,2026-05-08 18:10:00,,project,,1,,1,1,False,True,',
].join('\n');

describe('KilterImportComponent', () => {
  let fixture: ComponentFixture<KilterImportComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KilterImportComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(KilterImportComponent);
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function load(content: string): void {
    fixture.componentInstance.load(content, 'kilter-logbook.csv');
    fixture.detectChanges();
  }

  it('starts by asking for the file', () => {
    expect(host.querySelector('[data-testid="import-choose"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="import-preview"]')).toBeNull();
  });

  it('previews the import before saving anything', () => {
    load(LOGBOOK);

    const preview = text(host.querySelector('[data-testid="import-preview"]'));
    expect(preview).toContain('kilter-logbook.csv');
    expect(preview).toContain('2 climbing days, 3 climbs, 1 flash.');
    expect(preview).toContain('Fri 1 May 2026 – Fri 8 May 2026');
    expect(preview).toContain('1 send logged twice within 2 minutes counts once.');
    expect(preview).toContain('1 row is left out:');
    expect(preview).toContain('Odd One (2026-05-08): unknown grade “project”.');
  });

  it('explains a file that is not a Kilter logbook', () => {
    load('name,grade\nfoo,6A');

    expect(text(host.querySelector('[data-testid="import-error"]'))).toContain('missing columns');
    expect(host.querySelector('[data-testid="import-preview"]')).toBeNull();
  });

  it('imports on confirm and reports what was added', async () => {
    load(LOGBOOK);
    host.querySelector<HTMLElement>('[data-testid="import-confirm"]')!.click();

    const req = http.expectOne(`${environment.apiUrl}/imports/kilter`);
    expect(req.request.body.entries).toHaveLength(5);
    expect(typeof req.request.body.timeZone).toBe('string');
    req.flush({ added: 3, alreadyImported: 0, doubleTaps: 1, days: 2, problems: [] });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text(host.querySelector('[data-testid="import-done"]'))).toContain('3 climbs added on 2 days.');
  });

  it('says so when everything was imported before', async () => {
    load(LOGBOOK);
    host.querySelector<HTMLElement>('[data-testid="import-confirm"]')!.click();
    http
      .expectOne(`${environment.apiUrl}/imports/kilter`)
      .flush({ added: 0, alreadyImported: 3, doubleTaps: 1, days: 0, problems: [] });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text(host.querySelector('[data-testid="import-done"]'))).toContain('already in your log');
  });

  it('keeps the preview and shows the error when the import fails', async () => {
    load(LOGBOOK);
    host.querySelector<HTMLElement>('[data-testid="import-confirm"]')!.click();
    http.expectOne(`${environment.apiUrl}/imports/kilter`).error(new ProgressEvent('error'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(host.querySelector('[data-testid="import-preview"]')).not.toBeNull();
    expect(text(host.querySelector('[data-testid="import-error"]'))).toContain('The import failed.');
  });
});
