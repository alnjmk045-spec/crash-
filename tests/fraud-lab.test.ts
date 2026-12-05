import { describe, expect, it } from 'vitest';
import {
  FRAUD_THRESHOLDS,
  LEVEL_CUTOFFS,
  levelFor,
  loginFailureSignal,
  offerwallIpSignal,
  pointsVelocitySignal,
  rankSignals,
  sharedIpSignal,
  summarizeSignals,
  viewFarmingSignal
} from '../src/lib/fraud-lab';

describe('fraud lab scoring', () => {
  it('maps scores to the three levels at the cutoffs', () => {
    expect(levelFor(LEVEL_CUTOFFS.high)).toBe('high');
    expect(levelFor(LEVEL_CUTOFFS.high - 1)).toBe('medium');
    expect(levelFor(LEVEL_CUTOFFS.medium)).toBe('medium');
    expect(levelFor(LEVEL_CUTOFFS.medium - 1)).toBe('low');
    expect(levelFor(0)).toBe('low');
  });

  it('stays quiet below the shared-network thresholds', () => {
    expect(sharedIpSignal({ ip: '82.14.33.x', accounts: 2, events: 9 })).toBeNull();
    expect(sharedIpSignal({ ip: '82.14.33.x', accounts: 4, events: 3 })).toBeNull();
  });

  it('flags a shared network and climbs with more accounts', () => {
    const three = sharedIpSignal({ ip: '82.14.33.x', accounts: 3, events: 4 });
    const five = sharedIpSignal({ ip: '82.14.33.x', accounts: 5, events: 4 });
    expect(three?.kind).toBe('SHARED_IP');
    expect(three?.level).toBe('medium');
    expect(five!.score).toBeGreaterThan(three!.score);
    expect(three?.detail).toContain('3');
  });

  it('flags view farming only when one network produced several viewers', () => {
    expect(viewFarmingSignal({ videoId: 'v1', title: 'x', maxViewersPerIp: 4, views: 90, ips: 20 })).toBeNull();
    const flagged = viewFarmingSignal({ videoId: 'v1', title: 'عنوان', maxViewersPerIp: 9, views: 90, ips: 20 });
    expect(flagged?.href).toBe('/admin/videos');
    expect(flagged?.level).toBe('high');
    expect(flagged?.subject).toBe('عنوان');
  });

  it('flags points velocity and links to the member', () => {
    expect(pointsVelocitySignal({ userId: 'u1', username: 'kareem', points: 1999, entries: 40 })).toBeNull();
    const flagged = pointsVelocitySignal({ userId: 'u1', username: 'kareem', points: 4000, entries: 40 });
    expect(flagged?.subject).toBe('@kareem');
    expect(flagged?.href).toBe('/admin/users?q=kareem');
    expect(flagged?.score).toBeGreaterThanOrEqual(LEVEL_CUTOFFS.high);
  });

  it('flags offerwall clusters on one network', () => {
    expect(offerwallIpSignal({ ip: 'h1', accounts: 3, credits: 100 })).toBeNull();
    const flagged = offerwallIpSignal({ ip: 'h1', accounts: 3, credits: 1500 });
    expect(flagged?.kind).toBe('OFFERWALL_ABUSE');
    expect(flagged?.score).toBeGreaterThan(60);
  });

  it('flags repeated failed sign-ins', () => {
    expect(
      loginFailureSignal({ userId: 'u1', username: 'a', failures: FRAUD_THRESHOLDS.failedLogins - 1 })
    ).toBeNull();
    const flagged = loginFailureSignal({ userId: 'u1', username: 'a', failures: 15 });
    expect(flagged?.level).toBe('high');
    expect(flagged?.href).toBe('/admin/security');
  });

  it('never scores outside 0-100 and ranks worst first', () => {
    const huge = sharedIpSignal({ ip: 'big', accounts: 500, events: 9000 });
    expect(huge!.score).toBe(100);
    const ranked = rankSignals([huge!, loginFailureSignal({ userId: 'u2', username: 'b', failures: 8 })!]);
    expect(ranked[0].score).toBeGreaterThanOrEqual(ranked[1].score);
    const summary = summarizeSignals(ranked);
    expect(summary.total).toBe(2);
    expect(summary.high + summary.medium + summary.low).toBe(2);
    expect(summary.topScore).toBe(ranked[0].score);
  });
});
