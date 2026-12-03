import { describe, expect, it } from 'vitest';
import { oddsForMatch, pickWinner, scoreFor } from '../src/lib/sports-seed';

describe('sports demo catalog', () => {
  it('gives the stronger team shorter odds', () => {
    for (let i = 0; i < 50; i++) {
      const o = oddsForMatch(92, 70);
      expect(o.oddsHome).toBeLessThan(o.oddsAway);
      expect(o.oddsHome).toBeGreaterThanOrEqual(1.25);
      expect(o.oddsAway).toBeLessThanOrEqual(6.0);
      expect(o.oddsDraw).toBeGreaterThanOrEqual(2.9);
      expect(o.oddsDraw).toBeLessThanOrEqual(4.6);
    }
  });

  it('keeps even matches near evens', () => {
    const o = oddsForMatch(80, 80);
    expect(Math.abs(o.oddsHome - o.oddsAway)).toBeLessThan(0.5);
  });

  it('produces scores consistent with the winner', () => {
    for (let i = 0; i < 100; i++) {
      for (const w of ['HOME', 'DRAW', 'AWAY'] as const) {
        const s = scoreFor(w);
        if (w === 'HOME') expect(s.homeScore).toBeGreaterThan(s.awayScore);
        if (w === 'AWAY') expect(s.awayScore).toBeGreaterThan(s.homeScore);
        if (w === 'DRAW') expect(s.homeScore).toBe(s.awayScore);
        expect(s.homeScore).toBeLessThanOrEqual(4);
        expect(s.awayScore).toBeLessThanOrEqual(4);
        expect(s.homeScore).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('picks only valid winners', () => {
    const o = oddsForMatch(85, 75);
    for (let i = 0; i < 50; i++) {
      expect(['HOME', 'DRAW', 'AWAY']).toContain(pickWinner(o));
    }
  });
});
