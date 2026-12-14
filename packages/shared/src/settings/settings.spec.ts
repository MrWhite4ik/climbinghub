import { describe, expect, it } from 'vitest';
import { applySettingsChange, DEFAULT_SETTINGS, updateSettingsSchema, type UserSettingsDto } from './settings.js';

describe('DEFAULT_SETTINGS', () => {
  it('shows boulders in Font and routes in French', () => {
    expect(DEFAULT_SETTINGS).toEqual({ gradeScales: { boulder: 'font', route: 'french' } });
  });
});

describe('updateSettingsSchema', () => {
  it('accepts a change to one or both grade scales', () => {
    expect(updateSettingsSchema.parse({ gradeScales: { boulder: 'v' } })).toEqual({ gradeScales: { boulder: 'v' } });
    expect(updateSettingsSchema.parse({ gradeScales: { boulder: 'font', route: 'yds' } })).toEqual({
      gradeScales: { boulder: 'font', route: 'yds' },
    });
  });

  it('accepts an empty change', () => {
    expect(updateSettingsSchema.parse({})).toEqual({});
  });

  it('rejects a scale from the other family or an unknown one', () => {
    expect(updateSettingsSchema.safeParse({ gradeScales: { boulder: 'yds' } }).success).toBe(false);
    expect(updateSettingsSchema.safeParse({ gradeScales: { route: 'v' } }).success).toBe(false);
    expect(updateSettingsSchema.safeParse({ gradeScales: { route: 'uiaa' } }).success).toBe(false);
  });

  it('explains a wrong scale', () => {
    const result = updateSettingsSchema.safeParse({ gradeScales: { boulder: 'french' } });
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))).toEqual([
      'gradeScales.boulder',
    ]);
  });
});

describe('applySettingsChange', () => {
  const current: UserSettingsDto = { gradeScales: { boulder: 'font', route: 'yds' } };

  it('changes only what the change names', () => {
    expect(applySettingsChange(current, { gradeScales: { boulder: 'v' } })).toEqual({
      gradeScales: { boulder: 'v', route: 'yds' },
    });
  });

  it('keeps everything for an empty change', () => {
    expect(applySettingsChange(current, {})).toEqual(current);
  });

  it('does not modify the current settings', () => {
    applySettingsChange(current, { gradeScales: { route: 'french' } });
    expect(current.gradeScales.route).toBe('yds');
  });
});
