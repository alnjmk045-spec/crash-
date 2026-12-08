import { prisma } from '../db';
import { ApiError } from '../http';
import { DEFAULT_MONTHLY_CAP_POINTS } from '../partners';
import { cleanRates, effectiveTerms } from './rates';
import { nextMonthStart } from './terms-schedule';

/**
 * Per-partner commission terms and disputes.
 *
 * The program defaults live in src/lib/partners.ts. A partner may carry their
 * own rule: a rate per level and an optional monthly cap. Nothing here changes
 * what a commission is calculated on, only the rate and the ceiling, and every
 * accrual still lands as points through the existing engine.
 */

import type { EffectiveTerms } from './rates';
export type { EffectiveTerms } from './rates';
export { cleanRates, effectiveTerms } from './rates';

/** Terms for one partner, program defaults applied where the partner has none. */
export async function termsForPartner(
  partnerId: string,
  defaults: { rates: number[]; monthlyCap: number }
): Promise<EffectiveTerms> {
  const rule = await prisma.partnerCommissionRule.findUnique({ where: { partnerId } });
  return effectiveTerms(defaults, rule);
}

/** Writes or replaces a partner's rule. An empty rate list clears the override. */
export async function setPartnerRule(input: {
  partnerId: string;
  ratesBps?: number[];
  monthlyCapPoints?: number | null;
  note?: string;
  actorId: string;
}) {
  const partner = await prisma.partner.findUnique({ where: { id: input.partnerId }, select: { id: true } });
  if (!partner) throw new ApiError(404, 'الشريك مش موجود.', 'PARTNER_NOT_FOUND');

  const rates = cleanRates(input.ratesBps ?? []);
  const cap =
    typeof input.monthlyCapPoints === 'number' && input.monthlyCapPoints > 0
      ? Math.trunc(input.monthlyCapPoints)
      : null;

  // The change is dated: it applies from the first day of the following month
  // and the month already running keeps the terms it started with.
  const effectiveFrom = nextMonthStart(new Date());
  await prisma.partnerTermsVersion.create({
    data: {
      partnerId: input.partnerId,
      ratesBps: rates,
      monthlyCapPoints: cap,
      note: input.note?.trim().slice(0, 200) || null,
      createdById: input.actorId,
      effectiveFrom
    }
  });

  return prisma.partnerCommissionRule.upsert({
    where: { partnerId: input.partnerId },
    create: {
      partnerId: input.partnerId,
      ratesBps: rates,
      monthlyCapPoints: cap,
      note: input.note?.trim().slice(0, 200) || null,
      updatedById: input.actorId
    },
    update: {
      ratesBps: rates,
      monthlyCapPoints: cap,
      note: input.note?.trim().slice(0, 200) || null,
      updatedById: input.actorId
    }
  });
}

/** The program's own defaults, used when a partner has no rule. */
export const PROGRAM_DEFAULTS_CAP = DEFAULT_MONTHLY_CAP_POINTS;

/** A partner contesting one of their own commission rows. */
export async function openDispute(input: {
  partnerId: string;
  entryId: string;
  userId: string;
  reason: string;
}) {
  const entry = await prisma.commissionEntry.findFirst({
    where: { id: input.entryId, partnerId: input.partnerId },
    select: { id: true, status: true }
  });
  if (!entry) throw new ApiError(404, 'العمولة مش موجودة على حسابك.', 'COMMISSION_NOT_FOUND');
  if (entry.status === 'REVERSED') {
    throw new ApiError(409, 'العمولة دي ملغية بالفعل.', 'COMMISSION_REVERSED');
  }
  const open = await prisma.commissionDispute.findFirst({
    where: { entryId: entry.id, status: 'OPEN' },
    select: { id: true }
  });
  if (open) return prisma.commissionDispute.findUniqueOrThrow({ where: { id: open.id } });

  return prisma.commissionDispute.create({
    data: {
      entryId: entry.id,
      openedById: input.userId,
      reason: input.reason.trim().slice(0, 500)
    }
  });
}

/** A partner's disputes, newest first. */
export async function disputesFor(partnerId: string) {
  return prisma.commissionDispute.findMany({
    where: { entry: { partnerId } },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { entry: { select: { id: true, amountPoints: true, level: true, status: true } } }
  });
}

/** Every open dispute, for the admin desk. */
export async function openDisputes() {
  return prisma.commissionDispute.findMany({
    where: { status: 'OPEN' },
    orderBy: { createdAt: 'asc' },
    take: 100,
    include: {
      entry: {
        select: {
          id: true,
          amountPoints: true,
          level: true,
          status: true,
          partner: { select: { id: true, code: true, user: { select: { username: true } } } }
        }
      }
    }
  });
}

/**
 * Decides a dispute. Resolving one reverses the commission when it has not been
 * paid yet; an already paid commission is flagged rather than silently undone,
 * because undoing a paid row means moving points back out of a member's balance.
 */
export async function resolveDispute(input: {
  disputeId: string;
  actorId: string;
  decision: 'RESOLVED' | 'REJECTED';
  note?: string;
}) {
  const dispute = await prisma.commissionDispute.findUnique({
    where: { id: input.disputeId },
    include: { entry: { select: { id: true, status: true } } }
  });
  if (!dispute) throw new ApiError(404, 'الاعتراض مش موجود.', 'DISPUTE_NOT_FOUND');
  if (dispute.status !== 'OPEN') throw new ApiError(409, 'الاعتراض ده اتحسم خلاص.', 'DISPUTE_CLOSED');

  const note = input.note?.trim().slice(0, 500) || null;
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    if (input.decision === 'RESOLVED' && dispute.entry.status === 'PENDING') {
      await tx.commissionEntry.update({
        where: { id: dispute.entry.id },
        data: { status: 'REVERSED', note: `اعتراض مقبول · ${note ?? ''}`.trim() }
      });
    }
    return tx.commissionDispute.update({
      where: { id: dispute.id },
      data: {
        status: input.decision,
        resolvedById: input.actorId,
        resolvedAt: now,
        resolutionNote: note
      }
    });
  });
}

/** When a change written right now starts to apply: the first of next month. */
export function upcomingEffectiveFrom(now = new Date()): Date {
  return nextMonthStart(now);
}

/**
 * Writes the program-wide terms as a dated version. Same rule as a partner's
 * own rule: the running month is untouched and the change starts on the first
 * of the following month.
 */
export async function setProgramTerms(input: {
  ratesBps?: number[];
  monthlyCapPoints?: number | null;
  note?: string;
  actorId: string;
}) {
  const rates = cleanRates(input.ratesBps ?? []);
  const cap =
    typeof input.monthlyCapPoints === 'number' && input.monthlyCapPoints > 0
      ? Math.trunc(input.monthlyCapPoints)
      : null;
  return prisma.partnerTermsVersion.create({
    data: {
      partnerId: null,
      ratesBps: rates,
      monthlyCapPoints: cap,
      note: input.note?.trim().slice(0, 200) || null,
      createdById: input.actorId,
      effectiveFrom: nextMonthStart(new Date())
    }
  });
}

/**
 * Voids every commission a member's earnings produced, now and later. This is
 * the deterministic half of clause 6: once an account is voided for fraud,
 * accrual writes no payable row for it again and pending rows are reversed on
 * the spot with the reason attached.
 */
export async function voidSourceUser(input: { userId: string; reason: string; actorId: string }) {
  const reason = input.reason.trim().slice(0, 200);
  if (!reason) throw new ApiError(422, 'لازم سبب للإلغاء.', 'REASON_REQUIRED');

  const voidRow = await prisma.commissionVoid.upsert({
    where: { sourceUserId: input.userId },
    create: { sourceUserId: input.userId, reason, createdById: input.actorId },
    update: { reason, createdById: input.actorId }
  });

  const reversed = await prisma.commissionEntry.updateMany({
    where: { sourceUserId: input.userId, status: 'PENDING' },
    data: { status: 'REVERSED', note: `void: ${reason}` }
  });

  return { voidRow, reversed: reversed.count };
}

/**
 * The desk clearing a hold. RELEASED makes the row approvable again; VOIDED
 * reverses it. Either way the decision and who made it stay on the row.
 */
export async function resolveHolds(input: {
  ids: string[];
  decision: 'RELEASED' | 'VOIDED';
  actorId: string;
}) {
  const rows = await prisma.commissionEntry.findMany({
    where: { id: { in: input.ids }, holdReason: { not: null }, holdResolvedAt: null },
    select: { id: true }
  });
  if (rows.length === 0) return { resolved: 0, reversed: 0 };
  const ids = rows.map((r) => r.id);
  const now = new Date();

  if (input.decision === 'VOIDED') {
    await prisma.commissionEntry.updateMany({
      where: { id: { in: ids }, status: 'PENDING' },
      data: { status: 'REVERSED' }
    });
  }
  const updated = await prisma.commissionEntry.updateMany({
    where: { id: { in: ids } },
    data: { holdResolvedAt: now, holdResolvedById: input.actorId, holdDecision: input.decision }
  });
  return { resolved: updated.count, reversed: input.decision === 'VOIDED' ? ids.length : 0 };
}
