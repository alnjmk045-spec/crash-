import { handleError, ok } from '@/lib/http';
import { getClubAgent } from '@/lib/club/agent-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const agent = await getClubAgent();
    if (!agent) return ok({ agent: null });
    return ok({
      agent: {
        id: agent.id,
        code: agent.code,
        name: agent.name,
        email: agent.email,
        status: agent.status,
        commissionBps: agent.commissionBps,
        balance: agent.balance,
        lastLoginAt: agent.lastLoginAt
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
