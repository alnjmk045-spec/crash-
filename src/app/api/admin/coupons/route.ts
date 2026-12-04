import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { couponSchema } from '@/lib/coupons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.read');
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    return ok({ coupons });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.write');
    const body = couponSchema.parse(await readJson(req));
    const coupon = await prisma.coupon.create({
      data: {
        business: body.business,
        title: body.title,
        description: body.description || null,
        code: body.code.toUpperCase(),
        discountText: body.discountText,
        url: body.url || null,
        maxClaims: body.maxClaims ?? null,
        endsAt: body.endsAt ? new Date(body.endsAt) : null
      }
    });
    await audit({ actorId: user.id, action: 'SETTINGS_UPDATE', targetType: 'coupon', targetId: coupon.id, metadata: { business: coupon.business, title: coupon.title } });
    return ok({ coupon }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.write');
    const body = (await readJson(req)) as { id?: string; active?: boolean };
    if (!body.id || typeof body.active !== 'boolean') return ok({ ok: false });
    const coupon = await prisma.coupon.update({ where: { id: body.id }, data: { active: body.active } });
    return ok({ coupon });
  } catch (e) {
    return handleError(e);
  }
}
