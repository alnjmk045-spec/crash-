import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { activeExternalServices, buyExternalService } from '@/lib/external-promotions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The external promotion services a member may buy, and what they already bought. */
export async function GET() {
  try {
    const user = await requireUser();
    const [services, mine, balance] = await Promise.all([
      activeExternalServices(),
      prisma.externalOrder.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { service: { select: { name: true } } }
      }),
      prisma.user.findUnique({ where: { id: user.id }, select: { pointsBalance: true } })
    ]);
    return ok({ services, mine, pointsBalance: balance?.pointsBalance ?? 0 });
  } catch (e) {
    return handleError(e);
  }
}

/** Buys one service with points. The price comes from the row, never from here. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<{ serviceId?: string; target?: string; quantity?: number }>(req);
    if (!body.serviceId) throw new ApiError(422, 'اختار الخدمة الأول', 'MISSING_SERVICE');
    const order = await buyExternalService({
      userId: user.id,
      serviceId: body.serviceId,
      target: String(body.target ?? ''),
      quantity: Number(body.quantity ?? 0)
    });
    return ok({ order }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
