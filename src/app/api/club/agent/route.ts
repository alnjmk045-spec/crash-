import { prisma } from '@/lib/db';
import { handleError, ok } from '@/lib/http';
import { requireClubAgent } from '@/lib/club/agent-auth';
import { agentOverview } from '@/lib/club/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Agent self-service dashboard. Only ever returns rows belonging to the signed
 * in agent: the agentId comes from the session, never from the query string.
 */
export async function GET() {
  try {
    const agent = await requireClubAgent();
    const data = await agentOverview(agent.id);
    const totals = await prisma.clubDepositRequest.aggregate({
      where: { agentId: agent.id, status: 'APPROVED' },
      _sum: { amount: true },
      _count: true
    });
    return ok({
      agent: data.agent && {
        id: data.agent.id,
        code: data.agent.code,
        name: data.agent.name,
        status: data.agent.status,
        commissionBps: data.agent.commissionBps,
        balance: data.agent.balance
      },
      accounts: data.accounts,
      commissions: data.commissions,
      deposits: data.deposits,
      totals: {
        approvedDepositVolume: totals._sum.amount ?? 0,
        approvedDepositCount: totals._count
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
