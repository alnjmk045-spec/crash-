/**
 * Proposals: the only way ORACLE gets anything done.
 *
 * The rule this file exists to enforce: approving a proposal performs nothing.
 *
 *   PENDING   the assistant recorded a recommendation; nobody has decided.
 *   APPROVED  a top admin accepted it. No balance moved, no account changed.
 *             A human still has to go to the real screen and do the work.
 *   DONE      that human confirmed the real change exists. For money
 *             proposals the referenced balance request or payout is checked
 *             in the database first, so "done" cannot be typed into existence.
 *   REJECTED  a top admin declined it.
 *
 * The proposer can never approve their own proposal, mirroring the platform's
 * existing dual-approval rule for money.
 */

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';

export const PROPOSAL_KINDS = [
  'balance_change',
  'payout_decision',
  'account_action',
  'content_action',
  'broadcast',
  'task_assignment',
  'technical_fix'
] as const;

export type ProposalKind = (typeof PROPOSAL_KINDS)[number];

export function isProposalKind(v: string): v is ProposalKind {
  return (PROPOSAL_KINDS as readonly string[]).includes(v);
}

/**
 * Where a human actually performs this kind of change. Shown next to the
 * approve button, because approving does not do it.
 */
export const EXECUTION_PAGE: Record<ProposalKind, { href: string; ar: string; en: string }> = {
  balance_change: { href: '/admin/balance-requests', ar: 'طلبات الرصيد', en: 'Balance requests' },
  payout_decision: { href: '/admin/payouts', ar: 'طلبات الصرف', en: 'Payouts' },
  account_action: { href: '/admin/users', ar: 'المستخدمون', en: 'Users' },
  content_action: { href: '/admin/reports', ar: 'البلاغات', en: 'Reports' },
  broadcast: { href: '/admin/broadcast', ar: 'الإشعارات الجماعية', en: 'Broadcast' },
  task_assignment: { href: '/admin/tickets', ar: 'تذاكر الدعم', en: 'Support tickets' },
  technical_fix: { href: '/admin/health', ar: 'صحة النظام', en: 'System health' }
};

export const KIND_LABEL: Record<ProposalKind, { ar: string; en: string }> = {
  balance_change: { ar: 'تغيير رصيد', en: 'Balance change' },
  payout_decision: { ar: 'قرار صرف', en: 'Payout decision' },
  account_action: { ar: 'إجراء على حساب', en: 'Account action' },
  content_action: { ar: 'إجراء على محتوى', en: 'Content action' },
  broadcast: { ar: 'إشعار جماعي', en: 'Broadcast' },
  task_assignment: { ar: 'توزيع مهمة', en: 'Task assignment' },
  technical_fix: { ar: 'إصلاح تقني', en: 'Technical fix' }
};

export const STATUS_LABEL: Record<string, { ar: string; en: string }> = {
  PENDING: { ar: 'بانتظار قرار', en: 'Awaiting decision' },
  APPROVED: { ar: 'اتعتمد — لسه مش منفّذ', en: 'Approved — not done yet' },
  REJECTED: { ar: 'مرفوض', en: 'Rejected' },
  DONE: { ar: 'اتنفّذ خارج المساعد', en: 'Done outside the assistant' }
};

export function executionPageFor(kind: string) {
  return EXECUTION_PAGE[kind as ProposalKind] ?? null;
}

export async function createProposal(args: {
  kind: ProposalKind;
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  proposedBy: string;
}) {
  // The proposal and its audit row are written together or not at all. A
  // proposal with no audit row leaves nobody able to say who raised it or where
  // it came from, and the row is the record that it changed nothing.
  return prisma.$transaction(async (tx) => {
    const proposal = await tx.oracleProposal.create({
      data: {
        kind: args.kind,
        title: args.title.slice(0, 160),
        summary: args.summary.slice(0, 4000),
        payload: args.payload as never,
        proposedBy: args.proposedBy
      },
      select: { id: true, kind: true, title: true, status: true, createdAt: true }
    });

    await tx.auditLog.create({
      data: {
        actorId: args.proposedBy,
        action: 'ORACLE_PROPOSAL_CREATE',
        targetType: 'OracleProposal',
        targetId: proposal.id,
        metadata: {
          kind: args.kind,
          // Where it came from. `direct` means someone asked for it in a chat.
          source: typeof args.payload.source === 'string' ? args.payload.source : 'direct',
          department: typeof args.payload.department === 'string' ? args.payload.department : null,
          suggestedOwner: typeof args.payload.suggestedOwner === 'string' ? args.payload.suggestedOwner : null,
          conversationId: typeof args.payload.conversationId === 'string' ? args.payload.conversationId : null,
          // Said in the audit trail itself, not only in the UI.
          performedAction: false
        }
      }
    });

    return proposal;
  });
}

export async function listProposals(args: { status?: string; take?: number } = {}) {
  return prisma.oracleProposal.findMany({
    where: args.status ? { status: args.status as never } : {},
    orderBy: { createdAt: 'desc' },
    take: Math.min(Math.max(args.take ?? 30, 1), 100)
  });
}

/**
 * Decide a proposal. Records the decision and nothing else: no balance, no
 * account, no notification is touched here.
 */
export async function decideProposal(args: {
  id: string;
  decision: 'APPROVED' | 'REJECTED';
  actor: { id: string; isRoot: boolean; role: string };
  note?: string | null;
}) {
  if (!args.actor.isRoot && args.actor.role !== 'ROOT_ADMIN') {
    throw new ApiError(403, 'اعتماد الاقتراحات للإدارة العليا فقط', 'ORACLE_PROPOSAL_FORBIDDEN');
  }

  const proposal = await prisma.oracleProposal.findUnique({ where: { id: args.id } });
  if (!proposal) throw new ApiError(404, 'الاقتراح غير موجود', 'ORACLE_PROPOSAL_NOT_FOUND');
  if (proposal.status !== 'PENDING') {
    throw new ApiError(409, 'الاقتراح اتحسم بالفعل', 'ORACLE_PROPOSAL_DECIDED');
  }
  if (proposal.proposedBy && proposal.proposedBy === args.actor.id) {
    throw new ApiError(403, 'مينفعش تعتمد اقتراح انت كتبته', 'ORACLE_SELF_APPROVAL');
  }

  return prisma.oracleProposal.update({
    where: { id: args.id },
    data: {
      status: args.decision,
      decidedBy: args.actor.id,
      decidedAt: new Date(),
      decisionNote: args.note ?? null
    },
    select: { id: true, status: true, decidedBy: true, decidedAt: true }
  });
}

/**
 * Confirm that the real change exists. Only after this does a proposal read as
 * done. Money kinds are checked against the row they point at, so a proposal
 * cannot be marked finished while the balance request is still pending.
 */
export async function markProposalDone(args: {
  id: string;
  actor: { id: string; isRoot: boolean; role: string };
  note: string;
  reference?: string | null;
}): Promise<{ id: string; status: string; verifiedAgainst: string | null }> {
  const proposal = await prisma.oracleProposal.findUnique({ where: { id: args.id } });
  if (!proposal) throw new ApiError(404, 'الاقتراح غير موجود', 'ORACLE_PROPOSAL_NOT_FOUND');
  if (proposal.status === 'DONE') {
    throw new ApiError(409, 'الاقتراح متسجل كمنفّذ بالفعل', 'ORACLE_PROPOSAL_DONE');
  }
  if (proposal.status !== 'APPROVED') {
    throw new ApiError(409, 'مينفعش يتسجل كمنفّذ قبل ما يتعتمد', 'ORACLE_PROPOSAL_NOT_APPROVED');
  }
  if (args.note.trim().length < 5) {
    throw new ApiError(422, 'اكتب مرجع التنفيذ: رقم الطلب أو العملية اللي اتنفّذت', 'ORACLE_PROOF_REQUIRED');
  }

  const payload = (proposal.payload ?? {}) as Record<string, unknown>;
  let verifiedAgainst: string | null = null;

  if (proposal.kind === 'balance_change') {
    const id = typeof payload.balanceRequestId === 'string' ? payload.balanceRequestId : null;
    if (!id) {
      throw new ApiError(422, 'الاقتراح مش مربوط بطلب رصيد — اربطه الأول قبل تسجيل التنفيذ', 'ORACLE_PROOF_MISSING');
    }
    const request = await prisma.balanceRequest.findUnique({ where: { id } });
    if (!request || request.status === 'PENDING') {
      throw new ApiError(409, 'طلب الرصيد لسه بانتظار موافقة — مفيش تنفيذ حقيقي يتسجل', 'ORACLE_PROOF_NOT_DONE');
    }
    verifiedAgainst = `BalanceRequest ${id} (${request.status})`;
  }

  if (proposal.kind === 'payout_decision') {
    const id = typeof payload.payoutId === 'string' ? payload.payoutId : null;
    if (!id) {
      throw new ApiError(422, 'الاقتراح مش مربوط بطلب صرف — اربطه الأول قبل تسجيل التنفيذ', 'ORACLE_PROOF_MISSING');
    }
    const payout = await prisma.payout.findUnique({ where: { id } });
    if (!payout || payout.status === 'REQUESTED') {
      throw new ApiError(409, 'طلب الصرف لسه مااتراجعتش — مفيش تنفيذ حقيقي يتسجل', 'ORACLE_PROOF_NOT_DONE');
    }
    verifiedAgainst = `Payout ${id} (${payout.status})`;
  }

  const line = [
    proposal.decisionNote ? `${proposal.decisionNote}` : null,
    `تم التنفيذ خارج المساعد: ${args.note.trim()}${args.reference ? ` — مرجع: ${args.reference.trim()}` : ''}${
      verifiedAgainst ? ` — اتأكد من ${verifiedAgainst}` : ''
    } (بواسطة ${args.actor.id})`
  ]
    .filter(Boolean)
    .join('\n');

  await prisma.oracleProposal.update({
    where: { id: args.id },
    data: { status: 'DONE', decisionNote: line }
  });

  return { id: args.id, status: 'DONE', verifiedAgainst };
}
