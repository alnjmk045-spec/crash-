import { z } from 'zod';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { prisma } from '@/lib/db';
import { confirmAffiliateEarning, rejectAffiliateEarning, recordAffiliateEarning } from '@/lib/affiliate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  action: z.enum(['record', 'confirm', 'reject']),
  code: z.string().trim().max(60).optional(),
  externalRef: z.string().trim().max(120).optional(),
  points: z.coerce.number().int().min(1).max(100_000).optional(),
  note: z.string().trim().max(300).optional(),
  earningId: z.string().trim().max(40).optional()
});

/** Pending conversions, so staff can settle them. */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const rows = await prisma.affiliateEarning.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 100,
      include: {
        user: { select: { username: true } },
        link: { include: { product: { select: { titleAr: true, merchant: true } } } }
      }
    });
    return ok({
      pending: rows.map((r) => ({
        id: r.id,
        member: r.user.username,
        product: r.link.product.titleAr,
        merchant: r.link.product.merchant,
        points: r.points,
        externalRef: r.externalRef,
        createdAt: r.createdAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Records a conversion the merchant reported, or settles one. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const body = bodySchema.parse(await readJson(req));

    if (body.action === 'record') {
      if (!body.code || !body.externalRef) {
        return ok({ error: 'code and externalRef are required' }, { status: 422 });
      }
      const created = await recordAffiliateEarning({
        code: body.code,
        externalRef: body.externalRef,
        points: body.points ?? null,
        note: body.note ?? null
      });
      return ok({ earning: created }, { status: 201 });
    }

    if (!body.earningId) return ok({ error: 'earningId is required' }, { status: 422 });

    if (body.action === 'confirm') {
      return ok(await confirmAffiliateEarning(body.earningId));
    }
    return ok(await rejectAffiliateEarning(body.earningId, body.note ?? null));
  } catch (e) {
    return handleError(e);
  }
}
