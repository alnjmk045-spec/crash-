import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_POLL_REWARD, POLL_REWARD_MAX } from '../src/lib/polls';
import {
  REFERRAL_SIGNUP_POINTS,
  REFERRAL_VERIFIED_POINTS,
  REFERRAL_ACTIVE_POINTS,
  REFERRAL_JOINEE_POINTS,
  REFERRAL_MONTHLY_CAP
} from '../src/lib/referral';
import { POINTS_RULES } from '../src/lib/points-rules';

/**
 * Reward economics. 100 points = 1 EGP, so any per-action reward that is large
 * enough to repeat is a cash leak. Kareem's decision, 2026-12-27: a vote pays
 * single-digit points, an invite pays at most 200 points and only for a
 * verified account, capped per inviting account per month.
 */
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('no per-action reward is worth farming', () => {
  it('a vote pays single digits', () => {
    expect(DEFAULT_POLL_REWARD).toBeLessThanOrEqual(9);
    expect(POLL_REWARD_MAX).toBeLessThanOrEqual(9);
  });

  it('an invite pays at most 200 points in total, and only after three days of play', () => {
    expect(REFERRAL_SIGNUP_POINTS).toBe(0);
    expect(REFERRAL_JOINEE_POINTS + REFERRAL_VERIFIED_POINTS + REFERRAL_ACTIVE_POINTS).toBeLessThanOrEqual(200);
    expect(REFERRAL_MONTHLY_CAP).toBeLessThanOrEqual(200);
    const referral = read('src/lib/referral.ts');
    expect(referral).toContain('REFERRAL_ACTIVE_DAYS');
    expect(referral).toContain('days < REFERRAL_ACTIVE_DAYS');
  });

  it('the stored poll reward is brought down by a migration, never raised', () => {
    const sql = read('prisma/migrations/20270102110000_reward_economics/migration.sql');
    expect(sql).toContain(`WHERE "key" = 'poll.reward'`);
    expect(sql).toContain('> 9');
  });

  it('the small everyday rewards stay small', () => {
    expect(POINTS_RULES.VIDEO_WATCHED).toBeLessThanOrEqual(5);
    expect(POINTS_RULES.VIDEO_LIKE_RECEIVED).toBeLessThanOrEqual(5);
    expect(POINTS_RULES.COMMENT_RECEIVED).toBeLessThanOrEqual(5);
    expect(POINTS_RULES.DAILY_LOGIN).toBeLessThanOrEqual(10);
    expect(POINTS_RULES.GAME_COMPLETED).toBeLessThanOrEqual(10);
  });
});

describe('the ad reward sits under what the ad earns', () => {
  it('pays nothing at all while the publisher account behind the unit is not ours', () => {
    const admob = read('src/lib/admob.ts');
    const points = Number(admob.match(/export const REWARDED_POINTS = (\d+);/)![1]);
    const cap = Number(admob.match(/export const REWARDED_DAILY_CAP = (\d+);/)![1]);
    // The publisher id behind the unit was never traced to the owner, so no
    // view is rewarded: a point paid against a stranger's account is a loss.
    expect(points).toBe(0);
    expect(cap).toBe(0);
    expect(admob).toMatch(/export const REWARDED_ADS_ENABLED = false;/);
    expect(points * 10).toBe(cap);
  });

  it('says in the code where the publisher id came from and why that turned it off', () => {
    const admob = read('src/lib/admob.ts');
    expect(admob).toContain('0976bd24');
    expect(admob).toContain('pub-5883534617644283');
    expect(admob).toContain('access denied');
  });

  it('the card cannot offer an ad and the callback cannot credit one while it is off', () => {
    const card = read('src/components/RewardedAdCard.tsx');
    const ssv = read('src/app/api/ads/rewarded/ssv/route.ts');
    const token = read('src/app/api/ads/rewarded/route.ts');
    expect(card).toContain('status?.enabled');
    expect(ssv).toContain('rewardedPays()');
    expect(token).toContain('rewardedPays()');
  });

  it('no publisher id sits in the build as a default', () => {
    const adsense = read('src/lib/adsense.ts');
    // The id may be named in the comment that explains why it was removed, but
    // it must not be a fallback value the build ships with.
    expect(adsense).toContain("process.env.NEXT_PUBLIC_ADSENSE_CLIENT || ''");
    expect(adsense).not.toMatch(/FALLBACK_CLIENT/);
  });
});

describe('the invite works on a build with no mail at all', () => {
  it('the dashboard prints the numbers again', () => {
    const page = read('src/app/invite/page.tsx');
    expect(page).toContain('data.activeDays');
    expect(page).toContain('+{data.rewards.joinBonus}');
  });

  it('nothing in the invite path reads mail configuration', () => {
    for (const file of ['src/app/api/referral/route.ts', 'src/app/join/[code]/page.tsx', 'src/app/invite/page.tsx', 'src/lib/referral.ts']) {
      expect(read(file)).not.toContain('verificationMailReachable');
      expect(read(file)).not.toContain('emailConfigured');
    }
  });

  it('the sign-in screen offers a recovery request that does not need mail', () => {
    expect(read('src/app/forgot-password/page.tsx')).toContain('/api/auth/recovery-request');
    const route = read('src/app/api/auth/recovery-request/route.ts');
    expect(route).toContain('supportTicket.create');
    expect(route).toContain('طلب استعادة كلمة مرور');
  });
});
