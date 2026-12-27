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

  it('an invite pays at most 200 points in total, and only after verification', () => {
    expect(REFERRAL_SIGNUP_POINTS).toBe(0);
    expect(REFERRAL_JOINEE_POINTS + REFERRAL_VERIFIED_POINTS + REFERRAL_ACTIVE_POINTS).toBeLessThanOrEqual(200);
    expect(REFERRAL_MONTHLY_CAP).toBeLessThanOrEqual(200);
    const referral = read('src/lib/referral.ts');
    expect(referral).toContain('if (!user.emailVerified && !user.verifiedAt)');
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
  it('pays a placeholder below any plausible eCPM, not the old 0.6 EGP a view', () => {
    const admob = read('src/lib/admob.ts');
    const points = Number(admob.match(/export const REWARDED_POINTS = (\d+);/)![1]);
    const cap = Number(admob.match(/export const REWARDED_DAILY_CAP = (\d+);/)![1]);
    // 100 points = 1 EGP. 10 points a view is 0.10 EGP; 100 a day is 1 EGP.
    expect(points).toBeLessThanOrEqual(10);
    expect(cap).toBeLessThanOrEqual(100);
    expect(points * 10).toBe(cap);
  });

  it('says in the code that the number is a placeholder, not a measurement', () => {
    const admob = read('src/lib/admob.ts');
    expect(admob).toContain('PLACEHOLDER');
    expect(admob).toContain('no access to AdMob or');
  });
});

describe('an invite surface never prints a number it cannot pay', () => {
  it('the invite dashboard knows whether verification is possible', () => {
    expect(read('src/app/api/referral/route.ts')).toContain('verificationAvailable: verificationMailReachable()');
    const page = read('src/app/invite/page.tsx');
    expect(page).toContain('data.verificationAvailable ?');
    expect(page).toContain('مفيش نقاط دعوات بتتصرف');
  });

  it('a provider key alone does not count as mail that reaches members', () => {
    const email = read('src/lib/email.ts');
    expect(email).toContain('export function verificationMailReachable');
    expect(email).toContain("process.env.EMAIL_CAN_REACH_MEMBERS?.trim() === 'true'");
  });

  it('the join landing page drops the amount when mail is not configured', () => {
    const page = read('src/app/join/[code]/page.tsx');
    expect(page).toContain('verificationMailReachable()');
    expect(page).toContain('بتتصرف بعد ما تأكّد بريدك الإلكتروني');
  });
});
