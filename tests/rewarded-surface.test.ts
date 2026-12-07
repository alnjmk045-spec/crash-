import { describe, expect, it } from 'vitest';
import { rewardedState } from '../src/lib/rewarded-surface';

const base = { enabled: true, configured: true, remainingToday: 300, cooldownUntil: null };

describe('rewarded surface', () => {
  it('ships closed until someone turns it on', () => {
    expect(rewardedState({ ...base, enabled: false }).reason).toBe('OFF');
    expect(rewardedState({ ...base, enabled: false }).available).toBe(false);
  });

  it('stays closed when no network is configured', () => {
    expect(rewardedState({ ...base, configured: false }).reason).toBe('NOT_CONFIGURED');
  });

  it('closes at the daily cap', () => {
    expect(rewardedState({ ...base, remainingToday: 0 }).reason).toBe('DAILY_CAP');
  });

  it('reports the cooldown in seconds', () => {
    const now = new Date('2026-12-07T02:00:00.000Z');
    const state = rewardedState({ ...base, cooldownUntil: '2026-12-07T02:00:30.000Z', now });
    expect(state.reason).toBe('COOLDOWN');
    expect(state.secondsLeft).toBe(30);
  });

  it('opens when everything lines up', () => {
    expect(rewardedState(base).available).toBe(true);
    expect(rewardedState({ ...base, cooldownUntil: '2020-01-01T00:00:00.000Z' }).available).toBe(true);
  });
});
