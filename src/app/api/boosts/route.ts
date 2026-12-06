import { z } from 'zod';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { BOOST_HOURS, BOOST_WEIGHT, boostCost, boostPrice, buyBoost, myActiveBoost } from '@/lib/boosts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const buySchema = z.object({ hours: z.coerce.number().int().min(1).max(72).default(24) });

/** What a boost costs and whether the caller has one running. */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const price = await boostPrice();
    const active = me ? await myActiveBoost(me.id) : null;
    return ok({
      pricePerDay: price,
      weight: BOOST_WEIGHT,
      options: BOOST_HOURS.map((h) => ({ hours: h, points: boostCost(price, h) })),
      active: active ? { endsAt: active.endsAt, points: active.points } : null,
      signedIn: Boolean(me)
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Buys a boost window with points. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`boost-buy:${user.id}`, 6, 24 * 60 * 60);
    const body = buySchema.parse(await readJson(req).catch(() => ({})));
    const result = await buyBoost(user.id, body.hours);
    return ok(result, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
