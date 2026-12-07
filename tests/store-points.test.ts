import { describe, expect, it } from 'vitest';
import { avatarPathFor, canBuyItem } from '../src/lib/store-points';
import { FRAMES, purchasableFrameCodes, unlockedFrameCodes } from '../src/lib/frames';

const item = (over: Partial<{ pricePoints: number; minTier: 'PRO' | 'ELITE' | null; kind: 'FRAME' | 'AVATAR' | 'VIP' }> = {}) => ({
  pricePoints: 1200,
  minTier: null,
  kind: 'FRAME' as const,
  ...over
});

const ent = (tier: 'FREE' | 'PRO' | 'ELITE') => ({ tier, storeDiscountPct: tier === 'PRO' ? 5 : tier === 'ELITE' ? 10 : 0 });

describe('points store purchase rules', () => {
  it('lets a free member buy an open item when the balance covers it', () => {
    const verdict = canBuyItem({ item: item(), entitlements: ent('FREE'), owned: false, balance: 1200 });
    expect(verdict).toEqual({ ok: true, price: 1200 });
  });

  it('refuses an item already owned', () => {
    const verdict = canBuyItem({ item: item(), entitlements: ent('FREE'), owned: true, balance: 99999 });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.code).toBe('ALREADY_OWNED');
  });

  it('refuses a tier-locked item for a free member', () => {
    const verdict = canBuyItem({ item: item({ minTier: 'PRO' }), entitlements: ent('FREE'), owned: false, balance: 99999 });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.code).toBe('TIER_REQUIRED');
  });

  it('allows a tier-locked item once the member is on that tier', () => {
    const verdict = canBuyItem({ item: item({ minTier: 'PRO' }), entitlements: ent('PRO'), owned: false, balance: 99999 });
    expect(verdict.ok).toBe(true);
  });

  it('refuses when points are short, and says how much is missing', () => {
    const verdict = canBuyItem({ item: item({ pricePoints: 5000 }), entitlements: ent('FREE'), owned: false, balance: 4999 });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) {
      expect(verdict.code).toBe('INSUFFICIENT_POINTS');
      expect(verdict.message).toContain('5,000');
      expect(verdict.message).toContain('4,999');
    }
  });

  it('charges the member rate after the tier discount', () => {
    const verdict = canBuyItem({ item: item({ pricePoints: 1200 }), entitlements: ent('ELITE'), owned: false, balance: 1080 });
    expect(verdict).toEqual({ ok: true, price: 1080 });
  });

  it('checks the discounted price against the balance, not the list price', () => {
    const verdict = canBuyItem({ item: item({ pricePoints: 1200 }), entitlements: ent('PRO'), owned: false, balance: 1140 });
    expect(verdict.ok).toBe(true);
  });

  it('refuses a rare item once its stock is gone', () => {
    const verdict = canBuyItem({ item: { ...item(), stock: 25, soldCount: 25 }, entitlements: ent('FREE'), owned: false, balance: 99999 });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.code).toBe('SOLD_OUT');
  });

  it('sells the last unit but not one more', () => {
    const last = canBuyItem({ item: { ...item(), stock: 25, soldCount: 24 }, entitlements: ent('FREE'), owned: false, balance: 99999 });
    expect(last.ok).toBe(true);
  });

  it('treats an item with no stock cap as always available', () => {
    const verdict = canBuyItem({ item: { ...item(), stock: null, soldCount: 0 }, entitlements: ent('FREE'), owned: false, balance: 99999 });
    expect(verdict.ok).toBe(true);
  });

  it('maps an avatar item to its bundled image', () => {
    expect(avatarPathFor('avatar-pharaoh')).toBe('/avatars/avatar-pharaoh.svg');
  });
});

describe('purchasable frames', () => {
  it('ships the frames that only the store can unlock', () => {
    expect(purchasableFrameCodes()).toEqual(['obsidian', 'aurora', 'steel', 'emerald', 'inferno', 'relic', 'royal']);
  });

  it('keeps a bought frame locked until the purchase is passed in', () => {
    const unlocked = unlockedFrameCodes({ pointsBalance: 0, role: 'USER', isRoot: false }, new Set());
    expect(unlocked).not.toContain('obsidian');
    const withPurchase = unlockedFrameCodes({ pointsBalance: 0, role: 'USER', isRoot: false }, new Set(), new Set(['obsidian']));
    expect(withPurchase).toContain('obsidian');
  });

  it('still unlocks achievement frames the old way', () => {
    const unlocked = unlockedFrameCodes({ pointsBalance: 0, role: 'USER', isRoot: false }, new Set(['first_game']));
    expect(unlocked).toContain('bronze');
  });

  it('has a store code for every purchasable frame', () => {
    for (const code of purchasableFrameCodes()) {
      expect(FRAMES.some((f) => f.code === code)).toBe(true);
    }
  });
});
