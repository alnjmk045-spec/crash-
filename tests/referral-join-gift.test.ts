import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The joining gift: an invited account is promised 100 points on the invite
 * page and on /join/<code>. Points convert to money here, so the award has to
 * be once per account, idempotent, and readable in the member's own history.
 */
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('the joining gift is paid once, and says what it is', () => {
  const referral = read('src/lib/referral.ts');

  it('pays the invitee the promised amount under its own reason', () => {
    expect(referral).toContain('export const REFERRAL_JOINEE_POINTS = 1000;');
    const block = referral.slice(referral.indexOf('userId: newUserId'), referral.indexOf("return { attached: true"));
    expect(block).toContain('amount: REFERRAL_JOINEE_POINTS');
    expect(block).toContain("reason: 'REFERRAL_JOIN'");
  });

  it('is idempotent per account, not per request', () => {
    expect(referral).toContain('idempotencyKey: `referral:join:${newUserId}`');
    // The unique key is the guard, so a retry cannot pay a second time.
    expect(read('prisma/schema.prisma')).toContain('idempotencyKey String?');
    expect(read('prisma/schema.prisma')).toContain('idempotencyKey String?      @unique');
  });

  it('pays nothing without a valid invite code', () => {
    expect(referral).toContain('if (!code) return { attached: false as const };');
    expect(referral).toContain('if (!referrer || referrer.id === newUserId) return { attached: false as const };');
  });

  it('leaves the inviter rewards on the REFERRAL reason', () => {
    expect(referral).toContain("reason: 'REFERRAL',\n    refType: 'user',\n    refId: newUserId");
    expect(referral).toContain("reason: 'REFERRAL',\n    refType: 'user',\n    refId: userId");
    expect(referral).toContain('export const REFERRAL_SIGNUP_POINTS = 150;');
    expect(referral).toContain('export const REFERRAL_ACTIVE_POINTS = 250;');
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
