import { z } from 'zod';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getEntitlements } from '@/lib/entitlements';
import { buyItem, catalogFor, myInventory } from '@/lib/store-points';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const buySchema = z.object({ code: z.string().trim().min(1).max(60) });

/** The points store: catalog priced for this member, plus their inventory. */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const [catalog, inventory, entitlements] = await Promise.all([
      catalogFor(me?.id ?? null),
      me ? myInventory(me.id) : Promise.resolve([]),
      me ? getEntitlements(me.id) : Promise.resolve(null)
    ]);
    return ok({
      catalog,
      inventory,
      entitlements,
      balance: me?.pointsBalance ?? 0,
      signedIn: Boolean(me)
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Buys one item with points. Nothing here charges money. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`store-buy:${user.id}`, 20, 60 * 60);
    const body = buySchema.parse(await readJson(req));
    const result = await buyItem(user.id, body.code);
    return ok(
      {
        item: result.item,
        price: result.price,
        balance: result.balance,
        vipEndsAt: result.vipEndsAt
      },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}
