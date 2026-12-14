import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { GradeDisplayService } from '../../core/grade-display.service';

import { GradeScalesCardComponent } from './grade-scales-card.component';

/** Ionic patches `textContent` on some components, so read the rendered markup. */
function text(element: Element | null): string {
  return (element?.innerHTML ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('GradeScalesCardComponent', () => {
  let fixture: ComponentFixture<GradeScalesCardComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let grades: GradeDisplayService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GradeScalesCardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    grades = TestBed.inject(GradeDisplayService);
    fixture = TestBed.createComponent(GradeScalesCardComponent);
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('offers Font or V for boulders and French or YDS for routes', () => {
    expect(text(host.querySelector('[data-testid="scale-boulder"]'))).toBe('Font V-scale');
    expect(text(host.querySelector('[data-testid="scale-route"]'))).toBe('French YDS');
  });

  it('marks the scales in use', () => {
    grades.scales.set({ boulder: 'v', route: 'french' });
    fixture.detectChanges();

    const boulder = host.querySelector<HTMLIonSegmentElement>('[data-testid="scale-boulder"]');
    const route = host.querySelector<HTMLIonSegmentElement>('[data-testid="scale-route"]');
    expect(boulder?.value).toBe('v');
    expect(route?.value).toBe('french');
  });

  it('saves a new scale', () => {
    fixture.componentInstance.setScale('boulder', 'v');

    const req = http.expectOne(`${environment.apiUrl}/me/settings`);
    expect(req.request.body).toEqual({ gradeScales: { boulder: 'v' } });
    req.flush({ gradeScales: { boulder: 'v', route: 'french' } });
  });

  it('does not save the scale already in use', () => {
    fixture.componentInstance.setScale('route', 'french');

    http.expectNone(`${environment.apiUrl}/me/settings`);
  });

  it('shows why a change could not be saved', async () => {
    fixture.componentInstance.setScale('route', 'yds');
    http.expectOne(`${environment.apiUrl}/me/settings`).error(new ProgressEvent('error'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text(host.querySelector('[data-testid="scale-error"]'))).toContain('Can’t reach the server');
    expect(grades.scales().route).toBe('french');
  });
});
