import { getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { listProducts, myOrders } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Products are public; a signed-in member also gets their own requests. */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const products = await listProducts();
    const orders = me ? await myOrders(me.id) : [];
    return ok({
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        priceCents: p.priceCents,
        currency: p.currency
      })),
      orders
    });
  } catch (e) {
    return handleError(e);
  }
}
