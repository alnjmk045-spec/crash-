/**
 * Proposals: the only way ORACLE gets anything done.
 *
 * When the assistant is asked to change data — credit a balance, approve a
 * payout, ban an account — it writes a proposal instead. A human with the right
 * role decides it, and the decision is recorded with their name. The proposer
 * can never be the approver, mirroring the platform's existing dual-approval
 * rule for money.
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

export async function createProposal(args: {
  kind: ProposalKind;
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  proposedBy: string;
}) {
  return prisma.oracleProposal.create({
    data: {
      kind: args.kind,
      title: args.title.slice(0, 160),
      summary: args.summary.slice(0, 4000),
      payload: args.payload as never,
      proposedBy: args.proposedBy
    },
    select: { id: true, kind: true, title: true, status: true, createdAt: true }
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
 * Decide a proposal. Only the top administration may decide, and never on a
 * proposal it wrote itself. Deciding does not execute anything: it records the
 * decision, and the human then performs the action in its own page.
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
