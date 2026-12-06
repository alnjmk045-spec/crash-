import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { audit } from '@/lib/audit';
import { approvePartner, programTotals, setPartnerStatus } from '@/lib/partners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  id: z.string().trim().min(1),
  action: z.enum(['approve', 'suspend', 'activate']),
  level: z.enum(['DIRECTOR', 'MANAGER', 'AGENT']).optional()
});

/** Partner desk: the network, its numbers and the queue of applications. */
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.read');

    const url = new URL(req.url);
    const status = url.searchParams.get('status');

    const [totals, partners] = await Promise.all([
      programTotals(),
      prisma.partner.findMany({
        where: status && status !== 'ALL' ? { status: status as never } : {},
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        take: 200,
        include: {
          user: { select: { id: true, username: true, email: true, pointsBalance: true } },
          parent: { select: { id: true, code: true } },
          _count: { select: { children: true, clicks: true } }
        }
      })
    ]);

    const sums = await prisma.commissionEntry.groupBy({
      by: ['partnerId', 'status'],
      _sum: { amountPoints: true }
    });
    const byPartner = new Map<string, { pending: number; approved: number }>();
    for (const row of sums) {
      const entry = byPartner.get(row.partnerId) ?? { pending: 0, approved: 0 };
      if (row.status === 'PENDING') entry.pending += row._sum.amountPoints ?? 0;
      if (row.status === 'APPROVED') entry.approved += row._sum.amountPoints ?? 0;
      byPartner.set(row.partnerId, entry);
    }

    return ok({
      totals,
      items: partners.map((p) => ({
        id: p.id,
        code: p.code,
        level: p.level,
        status: p.status,
        createdAt: p.createdAt,
        approvedAt: p.approvedAt,
        note: p.note,
        user: p.user,
        parentCode: p.parent?.code ?? null,
        subPartners: p._count.children,
        clicks: p._count.clicks,
        pendingPoints: byPartner.get(p.id)?.pending ?? 0,
        approvedPoints: byPartner.get(p.id)?.approved ?? 0
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Approves an application, changes a level, or suspends a partner. */
export async function PATCH(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.write');
    const body = patchSchema.parse(await readJson(req));

    if (body.action === 'approve') {
      const row = await approvePartner(body.id, body.level ?? 'AGENT');
      await audit({ actorId: actor.id, action: 'PARTNER_REVIEW', targetType: 'partner', targetId: row.id, metadata: { action: 'approve', level: row.level } });
      return ok({ id: row.id, status: row.status, level: row.level });
    }

    if (body.action === 'suspend') {
      const row = await setPartnerStatus(body.id, 'SUSPENDED');
      await audit({ actorId: actor.id, action: 'PARTNER_REVIEW', targetType: 'partner', targetId: row.id, metadata: { action: 'suspend' } });
      return ok({ id: row.id, status: row.status });
    }

    const row = await setPartnerStatus(body.id, 'ACTIVE');
    await audit({ actorId: actor.id, action: 'PARTNER_REVIEW', targetType: 'partner', targetId: row.id, metadata: { action: 'activate' } });
    return ok({ id: row.id, status: row.status });
  } catch (e) {
    if (e instanceof ApiError) return handleError(e);
    return handleError(e);
  }
}
