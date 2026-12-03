import { describe, expect, it } from 'vitest';
import { isSportsPath, SPORTS_ENABLED } from '../src/lib/feature-flags';

describe('sports feature flag', () => {
  it('is disabled by default (owner decision 2026-12-03)', () => {
    expect(SPORTS_ENABLED).toBe(false);
  });

  it('matches /sports and its subpaths only', () => {
    expect(isSportsPath('/sports')).toBe(true);
    expect(isSportsPath('/sports/matches')).toBe(true);
    expect(isSportsPath('/sportsbook')).toBe(false);
    expect(isSportsPath('/api/sports')).toBe(false);
    expect(isSportsPath('/admin/sports')).toBe(false);
  });
});
