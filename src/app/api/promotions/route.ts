import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { activePromotionProducts, buyPromotionWithPoints, expirePromotions, activePlacements } from '@/lib/promotions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The ترويج catalog a member can buy, and what they already have running. */
export async function GET() {
  try {
    const user = await requireUser();
    await expirePromotions();
    const [products, mine] = await Promise.all([
      activePromotionProducts(),
      prisma.promotionOrder.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { product: { select: { name: true, kind: true } } }
      })
    ]);
    const balance = await prisma.user.findUnique({ where: { id: user.id }, select: { pointsBalance: true } });
    return ok({ products, mine, pointsBalance: balance?.pointsBalance ?? 0 });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Buys one product with points. The catalog is the only source of price, and the
 * purchase itself is one transaction inside the library: the points leave, the
 * stock is claimed and the window opens together.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<{ productId?: string }>(req);
    if (!body.productId) throw new ApiError(422, 'اختار العرض الأول', 'MISSING_PRODUCT');
    const order = await buyPromotionWithPoints({
      userId: user.id,
      productId: body.productId,
      target: { type: 'PROFILE' }
    });
    return ok({ order }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** What a surface renders for placements: only the windows still running. */
export async function HEAD() {
  const live = await activePlacements();
  return new Response(null, { status: 200, headers: { 'x-live-placements': String(live.length) } });
}
