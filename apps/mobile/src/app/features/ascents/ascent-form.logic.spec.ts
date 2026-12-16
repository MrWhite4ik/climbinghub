import type { AscentDto } from '@climbinghub/shared';

import {
  ascentFormProblems,
  buildCreateRequest,
  buildUpdateRequest,
  emptyAscentForm,
  formFromAscent,
  gradePreview,
  placeKindFor,
  type AscentFormValue,
} from './ascent-form.logic';

const newBoulder = (changes: Partial<AscentFormValue> = {}): AscentFormValue => ({
  ...emptyAscentForm(),
  source: 'new',
  name: 'La Marie-Rose',
  discipline: 'boulder',
  grade: '6a',
  ...changes,
});

const existing = (changes: Partial<AscentFormValue> = {}): AscentFormValue => ({
  ...emptyAscentForm(),
  source: 'existing',
  climbId: 'c1',
  climbDiscipline: 'sport',
  ...changes,
});

describe('ascentFormProblems', () => {
  it('has none for a valid new climb', () => {
    expect(ascentFormProblems(newBoulder())).toEqual({});
  });

  it('needs a name and a grade that fits the discipline', () => {
    expect(ascentFormProblems(newBoulder({ name: '  ', grade: '5.11a' }))).toEqual({
      name: 'Enter a name.',
      grade: 'Not a boulder grade we know.',
    });
  });

  it('needs a chosen climb when logging one from before', () => {
    expect(ascentFormProblems(existing({ climbId: null }))).toEqual({
      climb: 'Choose a climb or describe a new one.',
    });
  });

  it('applies the shared ascent rules with the right discipline', () => {
    expect(ascentFormProblems(existing({ style: 'attempt', suggestedGrade: '7a' }))).toEqual({
      suggestedGrade: 'Only a send can suggest a grade.',
    });
    expect(ascentFormProblems(existing({ style: 'redpoint', attempts: 3, suggestedGrade: 'V5' }))).toEqual({
      suggestedGrade: 'Not a route grade we know.',
    });
    expect(ascentFormProblems(newBoulder({ style: 'flash', attempts: 2 }))).toEqual({
      attempts: 'A flash or onsight is done in one attempt.',
    });
  });
});

describe('buildCreateRequest', () => {
  it('puts a new climb on the boulder chosen inside the session’s place', () => {
    const value = newBoulder({ place: { id: 'boulder1', name: 'Big Roof', type: 'boulder' } });
    expect(buildCreateRequest(value)).toMatchObject({
      newClimb: { name: 'La Marie-Rose', discipline: 'boulder', grade: '6a', locationId: 'boulder1' },
    });
  });

  it('leaves the place out when no boulder was chosen', () => {
    expect(buildCreateRequest(newBoulder()).newClimb).not.toHaveProperty('locationId');
    expect(emptyAscentForm().place).toBeNull();
  });

  it('sends a new climb with only the fields that are filled in', () => {
    expect(buildCreateRequest(newBoulder({ style: 'redpoint', attempts: 3, notes: '  heel hook ' }))).toEqual({
      newClimb: { name: 'La Marie-Rose', discipline: 'boulder', grade: '6a' },
      style: 'redpoint',
      attempts: 3,
      notes: 'heel hook',
    });
  });

  it('sends an existing climb by id, with suggestion and rating', () => {
    expect(buildCreateRequest(existing({ style: 'redpoint', suggestedGrade: '7c+', rating: 4 }))).toEqual({
      climbId: 'c1',
      style: 'redpoint',
      attempts: 1,
      suggestedGrade: '7c+',
      rating: 4,
    });
  });
});

describe('editing', () => {
  const ascent: AscentDto = {
    id: 'a1',
    sessionId: 's1',
    climb: {
      id: 'c1',
      locationId: 'l1',
      name: 'Big Boss',
      discipline: 'boulder',
      setting: 'outdoor',
      grade: { label: '7C', system: 'font', difficulty: 150 },
      consensus: { difficulty: 150, voteCount: 1, source: 'original' },
    },
    style: 'redpoint',
    attempts: 5,
    suggestedGrade: { label: '7C+', system: 'font', difficulty: 160 },
    rating: 4,
    createdAt: '2026-12-06T10:00:00.000Z',
  };

  it('fills the form from an ascent', () => {
    expect(formFromAscent(ascent)).toMatchObject({
      source: 'existing',
      climbId: 'c1',
      climbDiscipline: 'boulder',
      style: 'redpoint',
      attempts: 5,
      suggestedGrade: '7C+',
      rating: 4,
      notes: '',
    });
  });

  it('sends every editable field, with null for cleared ones', () => {
    const form = { ...formFromAscent(ascent), style: 'attempt' as const, suggestedGrade: ' ', rating: null };
    expect(buildUpdateRequest(form)).toEqual({
      style: 'attempt',
      attempts: 5,
      suggestedGrade: null,
      rating: null,
      notes: null,
    });
  });
});

describe('gradePreview', () => {
  it('shows a valid grade in both scales of its family', () => {
    expect(gradePreview('7c+', 'boulder')).toBe('7C+ · V10');
    expect(gradePreview('7c', 'sport')).toBe('7c · 5.12d');
  });

  it('is empty for an unreadable grade', () => {
    expect(gradePreview('7z', 'boulder')).toBe('');
  });
});

describe('placeKindFor', () => {
  it('puts boulder problems on a boulder and routes on a wall', () => {
    expect(placeKindFor('boulder')).toBe('boulder');
    for (const discipline of ['sport', 'trad', 'top-rope'] as const) expect(placeKindFor(discipline)).toBe('wall');
  });
});
