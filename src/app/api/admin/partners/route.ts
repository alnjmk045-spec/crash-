import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { audit } from '@/lib/audit';
import { approvePartner, programTotals, suspendPartner } from '@/lib/partners';
import { decideApplication, reviewQueue } from '@/lib/partner/applications';
import { activatePartner } from '@/lib/partner/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/// Every level the schema knows. The three legacy values plus the four the
/// V4.0 hierarchy adds: without them the desk could not activate a sub-agent,
/// because the row sends its own level back with the action.
const PARTNER_LEVELS = [
  'DIRECTOR',
  'MANAGER',
  'AGENT',
  'MASTER_AGENT',
  'SENIOR_AGENT',
  'SUB_AGENT',
  'PARTNER_MANAGER'
] as const;

const patchSchema = z.object({
  id: z.string().trim().min(1),
  action: z.enum(['approve', 'suspend', 'activate', 'review']),
  level: z.enum(PARTNER_LEVELS).optional(),
  /// Required when action is `review`: the decision on an application.
  decision: z.enum(['APPROVED', 'REJECTED']).optional(),
  decisionNote: z.string().trim().max(300).optional()
});

/** Partner desk: the network, its numbers and the queue of applications. */
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.read');

    const url = new URL(req.url);
    const status = url.searchParams.get('status');

    const [totals, partners, applications] = await Promise.all([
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
      }),
      reviewQueue()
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

    // Active users per partner: the same 30-day field the rest of the platform uses.
    const partnerUserIds = partners.map((p) => p.user.id);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [referred, active] = await Promise.all([
      prisma.user.groupBy({ by: ['referredById'], where: { referredById: { in: partnerUserIds } }, _count: { _all: true } }),
      prisma.user.groupBy({
        by: ['referredById'],
        where: { referredById: { in: partnerUserIds }, lastActiveAt: { gte: since } },
        _count: { _all: true }
      })
    ]);
    const referredBy = new Map(referred.map((r) => [r.referredById ?? '', r._count._all]));
    const activeBy = new Map(active.map((r) => [r.referredById ?? '', r._count._all]));

    return ok({
      totals,
      applications: applications.map((a) => ({
        id: a.id,
        status: a.status,
        note: a.note,
        parentCode: a.parentCode,
        termsVersion: a.termsVersion,
        createdAt: a.createdAt,
        applicant: a.applicant
      })),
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
        members: referredBy.get(p.user.id) ?? 0,
        activeMembers: activeBy.get(p.user.id) ?? 0,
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

    if (body.action === 'review') {
      if (!body.decision) throw new ApiError(400, 'لازم تحدد القرار: قبول أو رفض.', 'DECISION_REQUIRED');
      const result = await decideApplication({
        applicationId: body.id,
        actorId: actor.id,
        decision: body.decision,
        level: body.level,
        decisionNote: body.decisionNote,
        ip: req.headers.get('x-forwarded-for')
      });
      await audit({
        actorId: actor.id,
        action: 'PARTNER_REVIEW',
        targetType: 'partner_application',
        targetId: result.application.id,
        metadata: {
          decision: body.decision,
          level: result.partner?.level ?? null,
          partnerId: result.partner?.id ?? null
        }
      });
      return ok({
        application: { id: result.application.id, status: result.application.status },
        partner: result.partner ? { id: result.partner.id, code: result.partner.code, level: result.partner.level } : null
      });
    }

    if (body.action === 'approve') {
      const row = await approvePartner(body.id, body.level ?? 'AGENT');
      await audit({ actorId: actor.id, action: 'PARTNER_REVIEW', targetType: 'partner', targetId: row.id, metadata: { action: 'approve', level: row.level } });
      return ok({ id: row.id, status: row.status, level: row.level });
    }

    if (body.action === 'suspend') {
      const row = await suspendPartner(body.id);
      await audit({ actorId: actor.id, action: 'PARTNER_REVIEW', targetType: 'partner', targetId: row.id, metadata: { action: 'suspend' } });
      return ok({ id: row.id, status: row.status });
    }

    const row = await activatePartner(body.id);
    await audit({ actorId: actor.id, action: 'PARTNER_REVIEW', targetType: 'partner', targetId: row.id, metadata: { action: 'activate' } });
    return ok({ id: row.id, status: row.status });
  } catch (e) {
    if (e instanceof ApiError) return handleError(e);
    return handleError(e);
  }
}
