import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { ORDER_STATUSES, productSchema, setOrderStatus, storeTotals, type OrderStatus } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.read');
    const [products, orders, totals] = await Promise.all([
      prisma.storeProduct.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] }),
      prisma.storeOrder.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          product: { select: { name: true } },
          user: { select: { username: true, email: true } }
        }
      }),
      storeTotals()
    ]);
    return ok({
      products,
      totals,
      orders: orders.map((o) => ({
        id: o.id,
        product: o.product.name,
        user: o.user.username,
        email: o.user.email,
        priceCents: o.priceCents,
        commissionCents: o.commissionCents,
        currency: o.currency,
        status: o.status,
        note: o.note,
        reference: o.reference,
        createdAt: o.createdAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'earnings.review');
    const body = productSchema.parse(await readJson(req));
    const product = await prisma.storeProduct.create({
      data: {
        name: body.name,
        description: body.description ? body.description : null,
        priceCents: Math.round(body.priceEgp * 100),
        commissionPercent: body.commissionPercent,
        active: body.active ?? true,
        sortOrder: body.sortOrder ?? 0
      }
    });
    return ok({ product: { id: product.id } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'earnings.review');
    const body = (await readJson(req)) as { id?: string; active?: boolean } & Record<string, unknown>;
    if (!body.id) return ok({ ok: false });
    const data: Record<string, unknown> = {};
    if (typeof body.active === 'boolean') data.active = body.active;
    if (body.name !== undefined) data.name = String(body.name).slice(0, 80);
    if (body.description !== undefined) data.description = body.description ? String(body.description).slice(0, 400) : null;
    if (body.priceEgp !== undefined) data.priceCents = Math.round(Number(body.priceEgp) * 100);
    if (body.commissionPercent !== undefined) data.commissionPercent = Number(body.commissionPercent);
    if (body.sortOrder !== undefined) data.sortOrder = Number(body.sortOrder);
    await prisma.storeProduct.update({ where: { id: body.id }, data });
    return ok({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}

/** Move an order: PAID after the member pays directly, then DELIVERED, or CANCELED. */
export async function PUT(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'earnings.review');
    const body = (await readJson(req)) as { id?: string; status?: string; reference?: string };
    if (!body.id || !body.status || !ORDER_STATUSES.includes(body.status as OrderStatus)) {
      return ok({ ok: false });
    }
    const order = await setOrderStatus(body.id, body.status as OrderStatus, user.id, body.reference);
    return ok({ order: { id: order.id, status: order.status } });
  } catch (e) {
    return handleError(e);
  }
}
