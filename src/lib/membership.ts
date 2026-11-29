import { prisma } from './db';
import type { MembershipTier } from '@prisma/client';

/**
 * Paid memberships — the platform's real revenue line.
 *
 * Points remain a closed game currency. Money is tracked separately in cents on
 * `PaymentOrder` / `Subscription`, so there is no path from points to cash and no
 * way for the game economy to leak into revenue reporting.
 */

export type Plan = {
  tier: Exclude<MembershipTier, 'FREE'>;
  name: string;
  nameEn: string;
  priceEgp: number;
  /** Effective monthly price when bought for a year. */
  yearlyEgp: number;
  badge: string;
  color: string;
  /** Multiplier applied to every point reward. */
  pointsMultiplier: number;
  perks: string[];
};

export const PLANS: Plan[] = [
  {
    tier: 'PRO',
    name: 'برو',
    nameEn: 'PRO',
    priceEgp: 99,
    yearlyEgp: 990,
    badge: '⚡',
    color: '#7dd3fc',
    pointsMultiplier: 2,
    perks: [
      'نقاط مضاعفة ×2 على كل مشاهدة ولعبة',
      'إخفاء كل الإعلانات',
      'شارة PRO بجانب اسمك',
      'حد سحب نقاط يومي أعلى',
      'دعم بأولوية'
    ]
  },
  {
    tier: 'ELITE',
    name: 'إيليت',
    nameEn: 'ELITE',
    priceEgp: 249,
    yearlyEgp: 2490,
    badge: '👑',
    color: '#f4d47c',
    pointsMultiplier: 3,
    perks: [
      'نقاط مضاعفة ×3 على كل نشاط',
      'إخفاء كل الإعلانات',
      'شارة ELITE ذهبية',
      'مكافأة كازينو يومية إضافية',
      'أولوية في الظهور على الصفحة الرئيسية',
      'دعم مباشر على تلجرام'
    ]
  }
];

export function planFor(tier: MembershipTier): Plan | null {
  return PLANS.find((p) => p.tier === tier) ?? null;
}

export function priceFor(tier: MembershipTier, months: number): number {
  const plan = planFor(tier);
  if (!plan) return 0;
  const m = Math.max(1, Math.min(12, Math.floor(months)));
  // Yearly purchases get the discounted rate; anything shorter is pro-rata.
  if (m === 12) return plan.yearlyEgp;
  return Math.round((plan.priceEgp * m * 100) / 100);
}

export type Membership = {
  tier: MembershipTier;
  active: boolean;
  endsAt: Date | null;
  multiplier: number;
  badge: string | null;
};

/** Current, non-expired membership for a user. Free tier when there is none. */
export async function getMembership(userId: string): Promise<Membership> {
  const sub = await prisma.subscription.findFirst({
    where: { userId, status: 'ACTIVE', endsAt: { gt: new Date() } },
    orderBy: { endsAt: 'desc' }
  });

  if (!sub) return { tier: 'FREE', active: false, endsAt: null, multiplier: 1, badge: null };

  const plan = planFor(sub.tier);
  return {
    tier: sub.tier,
    active: true,
    endsAt: sub.endsAt,
    multiplier: plan?.pointsMultiplier ?? 1,
    badge: plan?.badge ?? null
  };
}

/** Cheap boolean check for hot paths that only need "is this user paid?". */
export async function isPaidMember(userId: string): Promise<boolean> {
  const count = await prisma.subscription.count({
    where: { userId, status: 'ACTIVE', endsAt: { gt: new Date() } }
  });
  return count > 0;
}

/**
 * Grants (or extends) a membership. Extending stacks on top of an existing
 * expiry rather than truncating it, so a renewal never loses paid days.
 */
export async function activateSubscription(args: {
  userId: string;
  tier: Exclude<MembershipTier, 'FREE'>;
  months: number;
  priceCents: number;
  currency?: string;
  orderId?: string;
}) {
  const { userId, tier, months, priceCents, currency = 'EGP', orderId } = args;
  const now = new Date();

  const existing = await prisma.subscription.findFirst({
    where: { userId, status: 'ACTIVE', endsAt: { gt: now } },
    orderBy: { endsAt: 'desc' }
  });

  const base = existing ? existing.endsAt : now;
  const endsAt = new Date(base);
  endsAt.setMonth(endsAt.getMonth() + Math.max(1, Math.min(12, months)));

  if (existing) {
    return prisma.subscription.update({
      where: { id: existing.id },
      data: { tier, endsAt, priceCents, currency, status: 'ACTIVE', orderId: orderId ?? existing.orderId }
    });
  }

  return prisma.subscription.create({
    data: { userId, tier, endsAt, priceCents, currency, orderId, status: 'ACTIVE' }
  });
}

/** Expires memberships whose time is up. Safe to call repeatedly. */
export async function expireStaleSubscriptions() {
  return prisma.subscription.updateMany({
    where: { status: 'ACTIVE', endsAt: { lt: new Date() } },
    data: { status: 'EXPIRED' }
  });
}

/** Payment instructions shown to the buyer, per method. */
export const PAYMENT_METHODS = [
  {
    id: 'VODAFONE_CASH' as const,
    label: 'فودافون كاش',
    labelEn: 'Vodafone Cash',
    icon: '📱',
    instructions: 'حوّل المبلغ على رقم فودافون كاش ثم اكتب رقم العملية في الخانة.'
  },
  {
    id: 'INSTAPAY' as const,
    label: 'إنستاباي',
    labelEn: 'InstaPay',
    icon: '🏦',
    instructions: 'حوّل على حساب إنستاباي ثم اكتب رقم العملية (IPN).'
  },
  {
    id: 'BANK_TRANSFER' as const,
    label: 'تحويل بنكي',
    labelEn: 'Bank transfer',
    icon: '🏛️',
    instructions: 'حوّل على حساب البنك ثم اكتب رقم التحويل.'
  },
  {
    id: 'PAYPAL' as const,
    label: 'باي بال',
    labelEn: 'PayPal',
    icon: '💳',
    instructions: 'أرسل المبلغ ثم اكتب رقم عملية باي بال.'
  }
];
