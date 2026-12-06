import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The members who signed up with an agent's code.
 *
 * Read-only, and deliberately not a money view: no balance, no deposits, no
 * commission. Those live in the payouts and deposits tabs and are not this
 * screen's business.
 */
export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const agentId = new URL(req.url).searchParams.get('agentId') ?? '';
    if (agentId.length < 8) throw new ApiError(422, 'معرّف الوكيل مطلوب / agentId required', 'BAD_AGENT_ID');

    const agent = await prisma.clubAgent.findUnique({
      where: { id: agentId },
      select: { id: true, code: true, name: true }
    });
    if (!agent) throw new ApiError(404, 'الوكيل غير موجود / Agent not found', 'AGENT_NOT_FOUND');

    const members = await prisma.clubAccount.findMany({
      where: { agentId: agent.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        username: true,
        country: true,
        status: true,
        createdAt: true
      }
    });

    return ok({ agent, members });
  } catch (e) {
    return handleError(e);
  }
}
