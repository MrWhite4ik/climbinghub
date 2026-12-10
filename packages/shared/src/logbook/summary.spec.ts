import { describe, expect, it } from 'vitest';
import { summariseAscents, type AscentForSummary } from './summary.js';

const ascent = (discipline: AscentForSummary['discipline'], difficulty: number, style: AscentForSummary['style']) => ({
  discipline,
  difficulty,
  style,
});

describe('summariseAscents', () => {
  it('counts ascents and sends and finds the hardest send per family', () => {
    expect(
      summariseAscents([
        ascent('boulder', 150, 'redpoint'), // 7C
        ascent('boulder', 160, 'attempt'), // 7C+ tried, not sent
        ascent('boulder', 100, 'flash'),
        ascent('sport', 160, 'redpoint'), // 7c
        ascent('top-rope', 100, 'repeat'),
      ]),
    ).toEqual({
      ascentCount: 5,
      sendCount: 4,
      hardestSend: { boulder: 150, route: 160 },
    });
  });

  it('has no hardest send without sends', () => {
    expect(summariseAscents([ascent('boulder', 160, 'attempt')])).toEqual({
      ascentCount: 1,
      sendCount: 0,
      hardestSend: {},
    });
  });

  it('handles an empty session', () => {
    expect(summariseAscents([])).toEqual({ ascentCount: 0, sendCount: 0, hardestSend: {} });
  });
});
