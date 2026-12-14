import { describe, expect, it } from 'vitest';
import { settingFor } from './model.js';

describe('settingFor', () => {
  it('puts crags outdoors and gyms and training boards indoors', () => {
    expect(settingFor('crag')).toBe('outdoor');
    expect(settingFor('gym')).toBe('indoor');
    expect(settingFor('board')).toBe('indoor');
  });
});
