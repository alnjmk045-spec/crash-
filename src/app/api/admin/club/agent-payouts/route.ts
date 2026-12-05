import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  id: z.string().min(1),
  action: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().trim().max(300).optional()
});

export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'payouts.review');
    const requests = await prisma.clubAgentPayoutRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { agent: { select: { id: true, code: true, name: true, balance: true } } }
    });
    return ok({ requests });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'payouts.review');
    const body = schema.parse(await readJson(req));

    const request = await prisma.clubAgentPayoutRequest.findUnique({ where: { id: body.id } });
    if (!request) throw new ApiError(404, 'الطلب غير موجود / Request not found', 'NOT_FOUND');
    if (request.status !== 'PENDING') return ok({ request, alreadyReviewed: true });

    const updated = await prisma.$transaction(async (tx) => {
      if (body.action === 'REJECT') {
        // Rejection returns the held amount to the agent's commission balance.
        await tx.clubAgent.update({ where: { id: request.agentId }, data: { balance: { increment: request.amount } } });
      }
      return tx.clubAgentPayoutRequest.update({
        where: { id: request.id },
        data: {
          status: body.action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          reviewedBy: actor.id,
          reviewedAt: new Date(),
          rejectionReason: body.action === 'REJECT' ? body.reason?.trim() || 'Rejected by staff' : null
        }
      });
    });

    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: body.action === 'APPROVE' ? 'CLUB_AGENT_PAYOUT_APPROVED' : 'CLUB_AGENT_PAYOUT_REJECTED',
      targetType: 'ClubAgentPayoutRequest',
      targetId: request.id,
      meta: { amount: request.amount, agentId: request.agentId, reason: body.reason ?? null }
    });

    return ok({ request: updated });
  } catch (e) {
    return handleError(e);
  }
}
