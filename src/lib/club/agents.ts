import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { bpsOf } from './money';

type Tx = Prisma.TransactionClient;

export function normalizeAgentCode(code: string) {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
}

export async function findActiveAgent(code: string | null | undefined) {
  const normalized = normalizeAgentCode(code || '');
  if (!normalized) return null;
  return prisma.clubAgent.findFirst({ where: { code: normalized, status: 'ACTIVE' } });
}

/**
 * Accrue agent commission on an approved deposit. Commission is paid from the
 * house margin, never from the player's wallet, and is written in the same DB
 * transaction as the deposit credit so the two can never disagree.
 */
export async function accrueCommission(
  tx: Tx,
  input: { agentId: string; accountId: string; depositId: string; depositAmount: number }
) {
  const agent = await tx.clubAgent.findUnique({ where: { id: input.agentId } });
  if (!agent || agent.status !== 'ACTIVE' || agent.commissionBps <= 0) return null;
  const amount = bpsOf(input.depositAmount, agent.commissionBps);
  if (amount <= 0) return null;

  await tx.clubAgent.update({ where: { id: agent.id }, data: { balance: { increment: amount } } });
  return tx.clubAgentCommission.create({
    data: {
      agentId: agent.id,
      accountId: input.accountId,
      depositId: input.depositId,
      amount,
      bps: agent.commissionBps
    }
  });
}

export async function agentOverview(agentId: string) {
  const [agent, accounts, commissions, deposits] = await Promise.all([
    prisma.clubAgent.findUnique({ where: { id: agentId } }),
    prisma.clubAccount.count({ where: { agentId } }),
    prisma.clubAgentCommission.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { account: { select: { username: true } } }
    }),
    prisma.clubDepositRequest.findMany({
      where: { agentId, status: 'APPROVED' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { account: { select: { username: true } } }
    })
  ]);
  return { agent, accounts, commissions, deposits };
}
