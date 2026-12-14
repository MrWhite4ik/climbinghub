import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';

import { GradeDisplayService } from './grade-display.service';
import { UserSettingsService } from './user-settings.service';

const url = `${environment.apiUrl}/me/settings`;

describe('UserSettingsService', () => {
  let settings: UserSettingsService;
  let grades: GradeDisplayService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    settings = TestBed.inject(UserSettingsService);
    grades = TestBed.inject(GradeDisplayService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the saved scales into the grade display', async () => {
    const loading = settings.load();
    http.expectOne(url).flush({ gradeScales: { boulder: 'v', route: 'yds' } });
    await loading;

    expect(grades.scales()).toEqual({ boulder: 'v', route: 'yds' });
  });

  it('keeps the default scales when the server can’t be reached', async () => {
    const loading = settings.load();
    http.expectOne(url).error(new ProgressEvent('error'));
    await loading;

    expect(grades.scales()).toEqual({ boulder: 'font', route: 'french' });
  });

  it('shows a new scale at once and saves it', async () => {
    const saving = settings.setGradeScale('boulder', 'v');
    expect(grades.scales().boulder).toBe('v');

    const req = http.expectOne(url);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ gradeScales: { boulder: 'v' } });
    req.flush({ gradeScales: { boulder: 'v', route: 'french' } });
    await saving;

    expect(grades.scales()).toEqual({ boulder: 'v', route: 'french' });
    expect(settings.saveErrors()).toEqual([]);
  });

  it('goes back to the old scale and explains when saving fails', async () => {
    const saving = settings.setGradeScale('route', 'yds');
    http.expectOne(url).error(new ProgressEvent('error'));
    await saving;

    expect(grades.scales().route).toBe('french');
    expect(settings.saveErrors()).toEqual(['Can’t reach the server. Check that it is running.']);
  });

  it('ignores a slow first load once the user has changed a scale', async () => {
    const loading = settings.load();
    const saving = settings.setGradeScale('boulder', 'v');
    http.expectOne((req) => req.method === 'PATCH').flush({ gradeScales: { boulder: 'v', route: 'french' } });
    await saving;
    http.expectOne((req) => req.method === 'GET').flush({ gradeScales: { boulder: 'font', route: 'french' } });
    await loading;

    expect(grades.scales().boulder).toBe('v');
  });
});
