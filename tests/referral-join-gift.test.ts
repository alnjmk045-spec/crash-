import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  REFERRAL_JOINEE_POINTS,
  REFERRAL_VERIFIED_POINTS,
  REFERRAL_ACTIVE_POINTS,
  REFERRAL_MONTHLY_CAP
} from '../src/lib/referral';

/**
 * The joining gift and the invite payout. Points convert to money here
 * (100 points = 1 EGP), so an invite has to stay small, land only on a verified
 * account, and be capped per inviting account per month. Kareem's decision,
 * 2026-12-27.
 */
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('an invite pays a few points, on verification only', () => {
  const referral = read('src/lib/referral.ts');

  it('keeps every invite payout small', () => {
    expect(REFERRAL_JOINEE_POINTS).toBeLessThanOrEqual(200);
    expect(REFERRAL_VERIFIED_POINTS + REFERRAL_ACTIVE_POINTS).toBeLessThanOrEqual(200);
    expect(REFERRAL_MONTHLY_CAP).toBeLessThanOrEqual(200);
  });

  it('pays nothing at signup', () => {
    const attach = referral.slice(referral.indexOf('export async function attachReferral'), referral.indexOf('export async function referralPaidThisMonth'));
    expect(attach).not.toContain('awardPoints');
    expect(referral).toContain('export const REFERRAL_SIGNUP_POINTS = 0;');
  });

  it('pays the invitee on play, under its own reason, once per account', () => {
    const block = referral.slice(referral.indexOf('export async function creditReferralOnActivity'));
    expect(block).toContain('amount: REFERRAL_JOINEE_POINTS');
    expect(block).toContain("reason: 'REFERRAL_JOIN'");
    expect(block).toContain('idempotencyKey: `referral:join:${user.id}`');
  });

  it('pays nothing until the invited account has played three separate days', () => {
    const block = referral.slice(referral.indexOf('export async function creditReferralOnActivity'));
    expect(block).toContain('if (days < REFERRAL_ACTIVE_DAYS) return { credited: false as const, days };');
    expect(block).toContain('referralHeadroom');
    expect(referral).toContain('export const REFERRAL_ACTIVE_DAYS = 3;');
    expect(read('src/app/api/casino/bet/route.ts')).toContain('creditReferralOnActivity');
  });

  it('does not depend on email delivery', () => {
    expect(read('src/lib/email-verify.ts')).not.toContain('creditReferralOnVerification');
    expect(read('src/app/api/referral/route.ts')).not.toContain('verificationMailReachable');
  });

  it('caps what one inviting account can earn per month', () => {
    expect(referral).toContain('REFERRAL_MONTHLY_CAP');
    expect(referral).toContain('referralPaidThisMonth');
    const headroom = referral.slice(referral.indexOf('async function referralHeadroom'));
    expect(headroom).toContain('REFERRAL_MONTHLY_CAP - paid');
  });

  it('the new reason exists in the enum and is labelled for the member', () => {
    expect(read('prisma/schema.prisma')).toContain('REFERRAL_JOIN');
    for (const page of [
      'src/app/wallet/WalletClient.tsx',
      'src/app/account/transactions/page.tsx',
      'src/app/admin/rewards/page.tsx',
      'src/app/analytics/page.tsx'
    ]) {
      expect(read(page)).toContain('REFERRAL_JOIN');
    }
  });
});
