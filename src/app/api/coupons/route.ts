import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { liveCoupons } from '@/lib/coupons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Coupons are visible to everyone; a member's claimed codes are theirs alone. */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const coupons = await liveCoupons();
    const claimed = me
      ? new Set((await prisma.couponClaim.findMany({ where: { userId: me.id, couponId: { in: coupons.map((c) => c.id) } }, select: { couponId: true } })).map((c) => c.couponId))
      : new Set<string>();
    return ok({
      coupons: coupons.map((c) => ({
        id: c.id,
        business: c.business,
        title: c.title,
        description: c.description,
        discountText: c.discountText,
        url: c.url,
        endsAt: c.endsAt,
        soldOut: c.maxClaims !== null && c.claims >= c.maxClaims,
        claimed: claimed.has(c.id)
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
