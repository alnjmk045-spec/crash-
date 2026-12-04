import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson } from '@/lib/http';
import { orderSchema, requestOrder } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** A member requests a product. Payment happens outside the platform. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`store-order:${user.id}`, 10, 60 * 60);
    const body = orderSchema.parse(await readJson(req));
    const order = await requestOrder(user.id, body);
    return ok({ order: { id: order.id, status: order.status } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
