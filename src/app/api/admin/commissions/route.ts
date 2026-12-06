import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { accrueCommissions, approveCommissions, programTotals, reverseCommission } from '@/lib/partners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const postSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('accrue'), hours: z.coerce.number().int().min(1).max(720).optional() }),
  z.object({ action: z.literal('approve'), ids: z.array(z.string().trim().min(1)).min(1).max(200) }),
  z.object({ action: z.literal('reverse'), id: z.string().trim().min(1), reason: z.string().trim().max(200).optional() })
]);

/** The commission ledger, newest first. */
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'earnings.read');

    const url = new URL(req.url);
    const status = url.searchParams.get('status');

    const [totals, rows] = await Promise.all([
      programTotals(),
      prisma.commissionEntry.findMany({
        where: status && status !== 'ALL' ? { status: status as never } : {},
        orderBy: { createdAt: 'desc' },
        take: 200,
        include: {
          partner: { select: { id: true, code: true, level: true, user: { select: { username: true } } } }
        }
      })
    ]);

    const sourceIds = Array.from(new Set(rows.map((r) => r.sourceUserId)));
    const sources = await prisma.user.findMany({
      where: { id: { in: sourceIds } },
      select: { id: true, username: true }
    });
    const sourceName = new Map(sources.map((s) => [s.id, s.username]));

    return ok({
      totals,
      items: rows.map((r) => ({
        id: r.id,
        partner: r.partner.user.username,
        partnerCode: r.partner.code,
        level: r.level,
        source: sourceName.get(r.sourceUserId) ?? r.sourceUserId,
        basisPoints: r.basisPoints,
        rateBps: r.rateBps,
        amountPoints: r.amountPoints,
        status: r.status,
        createdAt: r.createdAt,
        approvedAt: r.approvedAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Runs the accrual job, approves a batch, or cancels one pending row. */
export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    const body = postSchema.parse(await readJson(req));

    if (body.action === 'accrue') {
      await requirePermission(actor, 'earnings.review');
      const result = await accrueCommissions({ hours: body.hours });
      return ok(result);
    }

    if (body.action === 'approve') {
      await requirePermission(actor, 'earnings.review');
      const result = await approveCommissions(body.ids, actor.id);
      await audit({
        actorId: actor.id,
        action: 'COMMISSION_APPROVE',
        targetType: 'commission',
        metadata: { requested: result.requested, paid: result.paid }
      });
      return ok(result);
    }

    await requirePermission(actor, 'earnings.review');
    const row = await reverseCommission(body.id, body.reason || 'cancelled by staff');
    await audit({ actorId: actor.id, action: 'COMMISSION_REVERSE', targetType: 'commission', targetId: row.id });
    return ok({ id: row.id, status: row.status });
  } catch (e) {
    return handleError(e);
  }
}
