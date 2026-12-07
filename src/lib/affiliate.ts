import { prisma } from './db';
import { ApiError } from './http';

/**
 * Affiliate product links.
 *
 * A member picks a product from the catalogue, gets a link with their code, and
 * anyone who buys through it is attributed to them. Clicks are counted per link;
 * money is only counted when the merchant programme confirms a conversion, and
 * the payout is points, never EGP from us.
 */

/** Points a confirmed conversion pays, if the product does not set its own. */
export const DEFAULT_REWARD_POINTS = 500;

/** Ceiling on one confirmed conversion, so a bad catalogue row cannot mint. */
export const MAX_REWARD_POINTS = 100_000;

/** Clicks recorded per link per day before we stop counting, to blunt bots. */
export const MAX_CLICKS_PER_LINK_PER_DAY = 500;

/** A URL-safe code for one member's link to one product. */
export function linkCode(username: string, productSlug: string, random: () => number = Math.random): string {
  const user = username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'member';
  const product = productSlug.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'item';
  const suffix = Math.floor(random() * 36 ** 4)
    .toString(36)
    .padStart(4, '0');
  return `${user}-${product}-${suffix}`;
}

/** What a conversion is worth, clamped to the catalogue ceiling. */
export function rewardFor(productRewardPoints: number | null | undefined): number {
  const n = Math.floor(Number(productRewardPoints));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_REWARD_POINTS;
  return Math.min(n, MAX_REWARD_POINTS);
}

/** The catalogue a member can promote. */
export async function affiliateCatalogue() {
  return prisma.affiliateProduct.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 60,
    select: {
      id: true,
      slug: true,
      merchant: true,
      titleAr: true,
      descriptionAr: true,
      imageUrl: true,
      category: true,
      rewardPoints: true
    }
  });
}

/** A member's links with their clicks and confirmed earnings. */
export async function myAffiliateLinks(userId: string) {
  const links = await prisma.affiliateLink.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { slug: true, titleAr: true, merchant: true, rewardPoints: true } },
      _count: { select: { clickRows: true } },
      earnings: { select: { points: true, status: true } }
    }
  });

  return links.map((l) => {
    const confirmed = l.earnings.filter((e) => e.status === 'CONFIRMED');
    const pending = l.earnings.filter((e) => e.status === 'PENDING');
    return {
      code: l.code,
      productSlug: l.product.slug,
      titleAr: l.product.titleAr,
      merchant: l.product.merchant,
      rewardPoints: l.product.rewardPoints,
      clicks: l._count.clickRows,
      confirmedCount: confirmed.length,
      confirmedPoints: confirmed.reduce((sum, e) => sum + e.points, 0),
      pendingCount: pending.length,
      createdAt: l.createdAt
    };
  });
}

/** Creates (or returns) the caller's link for one product. */
export async function ensureAffiliateLink(userId: string, username: string, productSlug: string) {
  const product = await prisma.affiliateProduct.findUnique({ where: { slug: productSlug } });
  if (!product || !product.active) throw new ApiError(404, 'المنتج مش متاح.', 'PRODUCT_NOT_FOUND');

  const existing = await prisma.affiliateLink.findUnique({
    where: { userId_productId: { userId, productId: product.id } }
  });
  if (existing) return existing;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = linkCode(username, product.slug);
    try {
      return await prisma.affiliateLink.create({ data: { code, userId, productId: product.id } });
    } catch {
      // A code collision is rare and cheap to retry.
    }
  }
  throw new ApiError(500, 'تعذّر إنشاء اللينك، جرّب تاني.', 'LINK_FAILED');
}

/**
 * Records a visit through a link and returns where to send the visitor. The
 * daily ceiling stops a loop from inflating a member's click count.
 */
export async function recordAffiliateClick(code: string, referrer?: string | null) {
  const link = await prisma.affiliateLink.findUnique({
    where: { code },
    include: { product: { select: { targetUrl: true, active: true } } }
  });
  if (!link || !link.product.active) return null;

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const today = await prisma.affiliateClick.count({ where: { linkId: link.id, createdAt: { gte: since } } });

  if (today < MAX_CLICKS_PER_LINK_PER_DAY) {
    await prisma.$transaction([
      prisma.affiliateClick.create({ data: { linkId: link.id, referrer: referrer?.slice(0, 300) ?? null } }),
      prisma.affiliateLink.update({ where: { id: link.id }, data: { clicks: { increment: 1 } } })
    ]);
  }

  return { targetUrl: link.product.targetUrl, linkId: link.id, userId: link.userId };
}

/**
 * Records a conversion the merchant programme reported. It lands as PENDING and
 * pays nothing until staff confirm it.
 */
export async function recordAffiliateEarning(input: {
  code: string;
  externalRef: string;
  points?: number | null;
  note?: string | null;
}) {
  const link = await prisma.affiliateLink.findUnique({
    where: { code: input.code },
    include: { product: { select: { rewardPoints: true } } }
  });
  if (!link) throw new ApiError(404, 'اللينك مش موجود.', 'LINK_NOT_FOUND');

  const points = rewardFor(input.points ?? link.product.rewardPoints);
  try {
    return await prisma.affiliateEarning.create({
      data: {
        linkId: link.id,
        userId: link.userId,
        points,
        externalRef: input.externalRef.slice(0, 120),
        note: input.note?.slice(0, 300) ?? null
      }
    });
  } catch {
    throw new ApiError(409, 'التحويل ده متسجل قبل كده.', 'DUPLICATE_EARNING');
  }
}

/**
 * Staff confirmation: the conversion is real, so the member is paid in points
 * and the earning is closed. Idempotent, so a second confirm pays nothing.
 */
export async function confirmAffiliateEarning(earningId: string) {
  const earning = await prisma.affiliateEarning.findUnique({ where: { id: earningId } });
  if (!earning) throw new ApiError(404, 'التحويل مش موجود.', 'EARNING_NOT_FOUND');
  if (earning.status !== 'PENDING') return { confirmed: false, points: 0, status: earning.status };

  return prisma.$transaction(async (tx) => {
    const marked = await tx.affiliateEarning.updateMany({
      where: { id: earning.id, status: 'PENDING' },
      data: { status: 'CONFIRMED', confirmedAt: new Date() }
    });
    if (marked.count === 0) return { confirmed: false, points: 0, status: 'CONFIRMED' };

    const user = await tx.user.update({
      where: { id: earning.userId },
      data: { pointsBalance: { increment: earning.points } },
      select: { pointsBalance: true }
    });
    await tx.pointsLedger.create({
      data: {
        userId: earning.userId,
        amount: earning.points,
        reason: 'AFFILIATE_EARNING',
        refType: 'affiliate_earning',
        refId: earning.id,
        note: 'عمولة لينك شريك',
        idempotencyKey: `affiliate:${earning.id}`,
        balanceAfter: user.pointsBalance
      }
    });
    return { confirmed: true, points: earning.points, status: 'CONFIRMED' };
  });
}

/** Staff rejection: no points, and the earning is closed for good. */
export async function rejectAffiliateEarning(earningId: string, note?: string | null) {
  const earning = await prisma.affiliateEarning.findUnique({ where: { id: earningId } });
  if (!earning) throw new ApiError(404, 'التحويل مش موجود.', 'EARNING_NOT_FOUND');
  if (earning.status !== 'PENDING') return { rejected: false, status: earning.status };

  await prisma.affiliateEarning.updateMany({
    where: { id: earning.id, status: 'PENDING' },
    data: { status: 'REJECTED', note: note?.slice(0, 300) ?? null }
  });
  return { rejected: true, status: 'REJECTED' };
}
