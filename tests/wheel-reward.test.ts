import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { transfer } from '@/lib/wallet';
import { rewardMayBuy, REWARD_SPENDABLE_KINDS } from '@/lib/store-points';
import { isPlayBlockedPath } from '@/lib/app-variant';

const source = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/**
 * The wheel prize is random, so it is not money. These tests hold the four
 * impossibilities the owner set: the reward balance cannot be redeemed for EGP,
 * cannot be withdrawn, cannot be transferred into the redeemable balance, and
 * cannot buy another spin. They also prove a spin never touches the redeemable
 * points balance in the first place.
 */
describe('wheel prizes are not money', () => {
  const wheel = source('src/lib/wheel.ts');

  it('pays into the reward ledger, never the redeemable balance', () => {
    expect(wheel).toMatch(/kind:\s*'REWARD'/);
    expect(wheel).not.toMatch(/awardPoints/);
    expect(wheel).not.toMatch(/pointsBalance/);
    expect(wheel).not.toMatch(/kind:\s*'PLAY'/);
  });

  it('cannot buy another spin: the spin takes no payment at all', () => {
    const route = source('src/app/api/wheel/spin/route.ts');
    // No body, no amount, no wallet debit: a spin is free and daily, and the
    // only thing that gates it is the unique (member, Cairo day) row.
    expect(route).not.toMatch(/readJson|schema|amount|price|delta/);
    expect(wheel).not.toMatch(/delta:\s*-/);
    expect(wheel).not.toMatch(/INSUFFICIENT_REWARD|decrement/);
  });

  it('cannot be redeemed for EGP: the redeem route reads the points balance only', () => {
    const redeem = source('src/app/api/points/redeem/route.ts');
    expect(redeem).not.toMatch(/REWARD/);
    expect(redeem).toMatch(/pointsBalance/);
  });

  it('cannot be withdrawn: the payout request is built from earnings, never from a wallet ledger', () => {
    // The only route that creates a Payout row, plus the earnings balance it
    // reads. Neither has ever heard of the reward ledger.
    for (const f of ['src/app/api/earnings/payout/route.ts', 'src/lib/payouts.ts']) {
      const body = source(f);
      expect(body, f).not.toMatch(/REWARD/);
      expect(body, f).not.toMatch(/walletAccount/);
    }
    // And nowhere in the app is the reward account decremented outside the
    // store's cosmetic purchase.
    const store = source('src/lib/store-points.ts');
    const wheel = source('src/lib/wheel.ts');
    expect(store).toMatch(/decrement:\s*price/);
    expect(wheel).not.toMatch(/decrement/);
  });

  it('cannot be transferred into the redeemable balance, not even by an admin', async () => {
    await expect(
      transfer({ userId: 'u1', from: 'REWARD', to: 'PLAY', amount: 10, adminOverride: true })
    ).rejects.toThrow(/رصيد المكافآت/);
    await expect(
      transfer({ userId: 'u1', from: 'PLAY', to: 'REWARD', amount: 10, adminOverride: true })
    ).rejects.toThrow(/رصيد المكافآت/);
  });

  it('spends on cosmetics only: no VIP pass, no membership', () => {
    expect(rewardMayBuy('FRAME')).toBe(true);
    expect(rewardMayBuy('AVATAR')).toBe(true);
    expect(rewardMayBuy('BADGE')).toBe(true);
    expect(rewardMayBuy('TITLE')).toBe(true);
    expect(rewardMayBuy('VIP')).toBe(false);
    expect(REWARD_SPENDABLE_KINDS).not.toContain('VIP');
  });

  it('a reward purchase debits the reward ledger, not the points balance', () => {
    const store = source('src/lib/store-points.ts');
    expect(store).toMatch(/INSUFFICIENT_REWARD/);
    expect(store).toMatch(/store-reward:/);
    // The reward branch is the one that decrements the REWARD account.
    expect(store).toMatch(/kind:\s*'REWARD',\s*balance:\s*\{\s*gte:\s*price\s*\}/);
  });

  it('the wheel is not in the store build at all', () => {
    expect(isPlayBlockedPath('/wheel')).toBe(true);
    expect(isPlayBlockedPath('/api/wheel')).toBe(true);
    expect(isPlayBlockedPath('/api/wheel/spin')).toBe(true);
  });
});

describe('points for an approved video', () => {
  const ops = source('src/lib/admin-ops.ts');

  it('pays the owner-set amount, once per video, into the redeemable balance', () => {
    // The amount comes from settings, and 0 switches the payment off.
    expect(ops).toMatch(/settings\.videoApprovalPoints/);
    expect(ops).toMatch(/approvedPoints > 0/);
    // Still one award per video: the key is the video id, so a second approval
    // of the same video writes nothing.
    expect(ops).toMatch(/idempotencyKey:\s*`video-published:\$\{video\.id\}`/);
    // And it is paid to the author through the normal points ledger, not the
    // reward wallet: this is pay for approved work, not a prize.
    expect(ops).not.toMatch(/kind:\s*'REWARD'/);
    expect(ops).toMatch(/reason:\s*'VIDEO_PUBLISHED'/);
  });

  it('is 20 points by default, which is the number the owner approved', async () => {
    const { DEFAULT_SETTINGS } = await import('@/lib/settings');
    expect(DEFAULT_SETTINGS.videoApprovalPoints).toBe(20);
    // The wheel now ships with numbers and switched on. That is safe precisely
    // because it pays the reward wallet: nothing a spin pays can become money.
    expect(DEFAULT_SETTINGS.wheelEnabled).toBe(true);
    expect((DEFAULT_SETTINGS.wheelTiers as unknown[]).length).toBeGreaterThan(0);
  });
});
