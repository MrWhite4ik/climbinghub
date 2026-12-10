import { describe, expect, it } from 'vitest';
import { summariseHealth } from './health.js';

describe('summariseHealth', () => {
  it('is ok when every check is up', () => {
    expect(summariseHealth({ database: 'up', storage: 'up' })).toBe('ok');
  });

  it('is degraded when any check is down', () => {
    expect(summariseHealth({ database: 'down', storage: 'up' })).toBe('degraded');
  });

  it('is ok when there are no checks', () => {
    expect(summariseHealth({})).toBe('ok');
  });
});
