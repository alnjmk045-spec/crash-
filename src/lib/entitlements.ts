import type { MembershipTier } from '@prisma/client';
import { ApiError } from './http';
import { getMembership } from './membership';

/**
 * What a paid tier actually unlocks.
 *
 * The plan page has always advertised benefits; this module is the single
 * server-side answer to "may this member do that", so a gated route can never
 * be opened by editing the page in the browser. Nothing here touches money:
 * every benefit is a platform privilege (points rate, cosmetics, store access,
 * partner depth), not a withdrawal, a payout or a cash path.
 */

export const TIER_RANK: Record<MembershipTier, number> = { FREE: 0, PRO: 1, ELITE: 2 };

export type TierBenefit = {
  /** Percentage taken off every points-store price. */
  storeDiscountPct: number;
  /** May buy items marked with a minimum tier. */
  vipStore: boolean;
  /** Sees new sections before everyone else. */
  earlyAccess: boolean;
  /** Support tickets are answered first (priority flag on the ticket). */
  prioritySupport: boolean;
  /** How many levels of sub-partners this member may create (0 = none). */
  partnerDepth: number;
  /** Extra daily spins in the rewards wheel. */
  bonusSpins: number;
};

export const TIER_BENEFITS: Record<MembershipTier, TierBenefit> = {
  FREE: { storeDiscountPct: 0, vipStore: false, earlyAccess: false, prioritySupport: false, partnerDepth: 0, bonusSpins: 0 },
  PRO: { storeDiscountPct: 5, vipStore: true, earlyAccess: true, prioritySupport: true, partnerDepth: 1, bonusSpins: 2 },
  ELITE: { storeDiscountPct: 10, vipStore: true, earlyAccess: true, prioritySupport: true, partnerDepth: 2, bonusSpins: 5 }
};

export type Entitlements = TierBenefit & {
  tier: MembershipTier;
  active: boolean;
  endsAt: Date | null;
  /** Points-earn multiplier from the paid plan (1 for free members). */
  multiplier: number;
};

export function tierRank(tier: MembershipTier | null | undefined): number {
  return tier ? TIER_RANK[tier] ?? 0 : 0;
}

/** True when `have` is at least `need`. A null requirement is open to everyone. */
export function meetsTier(have: MembershipTier | null | undefined, need: MembershipTier | null | undefined): boolean {
  if (!need) return true;
  return tierRank(have) >= tierRank(need);
}

/** Pure builder so the rules can be tested without a database. */
export function entitlementsFor(tier: MembershipTier, multiplier = 1, endsAt: Date | null = null): Entitlements {
  return {
    tier,
    active: tier !== 'FREE',
    endsAt,
    multiplier: Math.max(1, multiplier),
    ...TIER_BENEFITS[tier]
  };
}

export async function getEntitlements(userId: string): Promise<Entitlements> {
  const membership = await getMembership(userId);
  return entitlementsFor(membership.tier, membership.multiplier, membership.endsAt);
}

/** Throws 403 when the member's tier is below the requirement. */
export async function requireTier(userId: string, need: MembershipTier | null | undefined): Promise<Entitlements> {
  const ent = await getEntitlements(userId);
  if (!meetsTier(ent.tier, need)) {
    throw new ApiError(403, 'الميزة دي لأعضاء الباقات المدفوعة.', 'TIER_REQUIRED', { requiredTier: need, currentTier: ent.tier });
  }
  return ent;
}

/** Discount in whole points for a price at a tier's rate. */
export function discountPoints(price: number, discountPct: number): number {
  if (price <= 0 || discountPct <= 0) return 0;
  const pct = Math.min(90, Math.max(0, discountPct));
  return Math.min(price, Math.floor((price * pct) / 100));
}

/** Price a member actually pays, after their tier discount. */
export function memberPrice(price: number, discountPct: number): number {
  return Math.max(0, price - discountPoints(price, discountPct));
}
