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
