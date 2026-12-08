import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError, clientIp } from '@/lib/http';
import { topUpConfig, createTopUpRequest, cancelTopUpRequest } from '@/lib/topups';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * What the member needs to buy points with money: the rate in force, the routes
 * the owner has filled in, their own requests, and their balance. When no route
 * is filled in the payload says so instead of pretending the screen works.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const [config, mine, balance] = await Promise.all([
      topUpConfig(),
      prisma.topUpRequest.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20
      }),
      prisma.user.findUnique({ where: { id: user.id }, select: { pointsBalance: true } })
    ]);
    return ok({ config, mine, pointsBalance: balance?.pointsBalance ?? 0 });
  } catch (e) {
    return handleError(e);
  }
}

/** Files a request. Nothing is credited here: the owner confirms the transfer. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<{ points?: number; method?: string; reference?: string; note?: string }>(req);
    if (!body.points) throw new ApiError(422, 'اكتب عدد النقاط', 'MISSING_POINTS');
    const request = await createTopUpRequest({
      userId: user.id,
      points: Number(body.points),
      method: String(body.method ?? ''),
      reference: body.reference ?? null,
      note: body.note ?? null,
      ip: clientIp(req)
    });
    return ok({ request }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** The member cancels their own request while it is still waiting. */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new ApiError(422, 'مفيش طلب محدد', 'MISSING_ID');
    const res = await cancelTopUpRequest({ id, userId: user.id, ip: clientIp(req) });
    return ok(res);
  } catch (e) {
    return handleError(e);
  }
}
