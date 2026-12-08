import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { accrueCommissions, approveCommissions, programTotals, reverseCommission } from '@/lib/partners';
import {
  openDisputes,
  resolveDispute,
  resolveHolds,
  setPartnerRule,
  setProgramTerms,
  voidSourceUser
} from '@/lib/partner/commission';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const postSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('accrue'), hours: z.coerce.number().int().min(1).max(720).optional() }),
  z.object({ action: z.literal('approve'), ids: z.array(z.string().trim().min(1)).min(1).max(200) }),
  z.object({ action: z.literal('reverse'), id: z.string().trim().min(1), reason: z.string().trim().max(200).optional() }),
  z.object({
    action: z.literal('setRule'),
    partnerId: z.string().trim().min(1),
    ratesBps: z.array(z.coerce.number().int().min(0).max(5000)).max(3).optional(),
    monthlyCapPoints: z.coerce.number().int().min(0).max(10_000_000).optional(),
    note: z.string().trim().max(200).optional()
  }),
  z.object({
    action: z.literal('resolveDispute'),
    id: z.string().trim().min(1),
    decision: z.enum(['RESOLVED', 'REJECTED']),
    note: z.string().trim().max(500).optional()
  }),
  // Program-wide terms, dated: applies from the first of the following month.
  z.object({
    action: z.literal('setProgramTerms'),
    ratesBps: z.array(z.coerce.number().int().min(0).max(5000)).max(3).optional(),
    monthlyCapPoints: z.coerce.number().int().min(0).max(10_000_000).optional(),
    note: z.string().trim().max(200).optional()
  }),
  // Clause 6, deterministic half: a member voided for fraud never pays again.
  z.object({
    action: z.literal('voidSource'),
    userId: z.string().trim().min(1),
    reason: z.string().trim().min(1).max(200)
  }),
  // Clause 6, suspicion half: the desk decides what a held row becomes.
  z.object({
    action: z.literal('resolveHolds'),
    ids: z.array(z.string().trim().min(1)).min(1).max(200),
    decision: z.enum(['RELEASED', 'VOIDED'])
  })
]);

/** The commission ledger, newest first. */
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'earnings.read');

    const url = new URL(req.url);
    const status = url.searchParams.get('status');

    const [totals, rows, disputes, rules] = await Promise.all([
      programTotals(),
      prisma.commissionEntry.findMany({
        where: status && status !== 'ALL' ? { status: status as never } : {},
        orderBy: { createdAt: 'desc' },
        take: 200,
        include: {
          partner: { select: { id: true, code: true, level: true, user: { select: { username: true } } } }
        }
      }),
      openDisputes(),
      prisma.partnerCommissionRule.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 200,
        include: { partner: { select: { code: true, user: { select: { username: true } } } } }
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
      disputes: disputes.map((d) => ({
        id: d.id,
        reason: d.reason,
        createdAt: d.createdAt,
        entry: {
          id: d.entry.id,
          amountPoints: d.entry.amountPoints,
          level: d.entry.level,
          status: d.entry.status,
          partnerCode: d.entry.partner.code,
          partner: d.entry.partner.user.username
        }
      })),
      rules: rules.map((r) => ({
        id: r.id,
        partnerId: r.partnerId,
        partnerCode: r.partner.code,
        partner: r.partner.user.username,
        ratesBps: r.ratesBps,
        monthlyCapPoints: r.monthlyCapPoints,
        note: r.note,
        updatedAt: r.updatedAt
      })),
      items: rows.map((r) => ({
        id: r.id,
        partner: r.partner.user.username,
        partnerCode: r.partner.code,
        level: r.level,
        source: sourceName.get(r.sourceUserId) ?? r.sourceUserId,
        sourceUserId: r.sourceUserId,
        basisPoints: r.basisPoints,
        rateBps: r.rateBps,
        amountPoints: r.amountPoints,
        status: r.status,
        holdReason: r.holdReason,
        heldAt: r.heldAt,
        holdDecision: r.holdDecision,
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

    if (body.action === 'setRule') {
      await requirePermission(actor, 'earnings.review');
      const rule = await setPartnerRule({
        partnerId: body.partnerId,
        ratesBps: body.ratesBps,
        monthlyCapPoints: body.monthlyCapPoints,
        note: body.note,
        actorId: actor.id
      });
      await audit({
        actorId: actor.id,
        action: 'SETTINGS_UPDATE',
        targetType: 'partner_commission_rule',
        targetId: rule.id,
        metadata: { partnerId: body.partnerId, ratesBps: rule.ratesBps, cap: rule.monthlyCapPoints }
      });
      return ok({ id: rule.id, ratesBps: rule.ratesBps, monthlyCapPoints: rule.monthlyCapPoints });
    }

    if (body.action === 'setProgramTerms') {
      await requirePermission(actor, 'earnings.review');
      const row = await setProgramTerms({
        ratesBps: body.ratesBps,
        monthlyCapPoints: body.monthlyCapPoints,
        note: body.note,
        actorId: actor.id
      });
      await audit({
        actorId: actor.id,
        action: 'SETTINGS_UPDATE',
        targetType: 'partner_terms_version',
        targetId: row.id,
        metadata: { scope: 'program', ratesBps: row.ratesBps, cap: row.monthlyCapPoints, effectiveFrom: row.effectiveFrom }
      });
      return ok({ id: row.id, effectiveFrom: row.effectiveFrom, ratesBps: row.ratesBps, monthlyCapPoints: row.monthlyCapPoints });
    }

    if (body.action === 'voidSource') {
      await requirePermission(actor, 'earnings.review');
      const result = await voidSourceUser({ userId: body.userId, reason: body.reason, actorId: actor.id });
      await audit({
        actorId: actor.id,
        action: 'COMMISSION_REVERSE',
        targetType: 'commission_source',
        targetId: body.userId,
        metadata: { reason: body.reason, reversed: result.reversed }
      });
      return ok({ userId: body.userId, reversed: result.reversed, reason: body.reason });
    }

    if (body.action === 'resolveHolds') {
      await requirePermission(actor, 'earnings.review');
      const result = await resolveHolds({ ids: body.ids, decision: body.decision, actorId: actor.id });
      await audit({
        actorId: actor.id,
        action: 'COMMISSION_REVERSE',
        targetType: 'commission_hold',
        metadata: { decision: body.decision, resolved: result.resolved }
      });
      return ok(result);
    }

    if (body.action === 'resolveDispute') {
      await requirePermission(actor, 'earnings.review');
      const dispute = await resolveDispute({
        disputeId: body.id,
        actorId: actor.id,
        decision: body.decision,
        note: body.note
      });
      await audit({
        actorId: actor.id,
        action: 'COMMISSION_REVERSE',
        targetType: 'commission_dispute',
        targetId: dispute.id,
        metadata: { decision: body.decision }
      });
      return ok({ id: dispute.id, status: dispute.status });
    }

    await requirePermission(actor, 'earnings.review');
    const row = await reverseCommission(body.id, body.reason || 'cancelled by staff');
    await audit({ actorId: actor.id, action: 'COMMISSION_REVERSE', targetType: 'commission', targetId: row.id });
    return ok({ id: row.id, status: row.status });
  } catch (e) {
    return handleError(e);
  }
}
