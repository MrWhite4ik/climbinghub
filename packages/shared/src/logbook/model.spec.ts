import { describe, expect, it } from 'vitest';
import { settingFor } from './model.js';

describe('settingFor', () => {
  it('puts crags outdoors and gyms and training boards indoors', () => {
    expect(settingFor('crag')).toBe('outdoor');
    for (const type of ['area', 'sector', 'boulder', 'wall'] as const) expect(settingFor(type)).toBe('outdoor');
    expect(settingFor('gym')).toBe('indoor');
    expect(settingFor('board')).toBe('indoor');
  });
});
