import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAgent } from '@/lib/club/agent-auth';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MIN = 1000; // 10.00 in minor units

const schema = z.object({
  amount: z.number().int().positive(),
  method: z.enum(['BANK_TRANSFER', 'AGENT_CASH', 'CRYPTO']).default('BANK_TRANSFER'),
  destination: z.string().trim().min(4).max(200),
  requestId: z.string().min(8).max(64)
});

export async function GET() {
  try {
    const agent = await requireClubAgent();
    const [requests, fresh] = await Promise.all([
      prisma.clubAgentPayoutRequest.findMany({ where: { agentId: agent.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.clubAgent.findUnique({ where: { id: agent.id }, select: { balance: true, commissionBps: true, code: true, name: true } })
    ]);
    return ok({ agent: fresh, requests });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * The agent's commission balance is held the moment the request is created, in
 * the same conditional update that checks the balance is sufficient. A retry
 * with the same requestId returns the first request instead of holding twice.
 */
export async function POST(req: Request) {
  try {
    const agent = await requireClubAgent();
    await checkRateLimit(`club-agent-payout:${agent.id}`, 6, 3600);
    const body = schema.parse(await readJson(req));
    if (body.amount < MIN) {
      throw new ApiError(422, 'الحد الأدنى للسحب 10.00 / Minimum payout is 10.00', 'BAD_AMOUNT', { min: MIN });
    }

    const existing = await prisma.clubAgentPayoutRequest.findUnique({ where: { idempotencyKey: body.requestId } });
    if (existing) return ok({ request: existing, replay: true });

    const request = await prisma.$transaction(async (tx) => {
      const held = await tx.clubAgent.updateMany({
        where: { id: agent.id, balance: { gte: body.amount } },
        data: { balance: { decrement: body.amount } }
      });
      if (held.count !== 1) {
        throw new ApiError(422, 'رصيد العمولة غير كافٍ / Commission balance is not enough', 'INSUFFICIENT_FUNDS');
      }
      return tx.clubAgentPayoutRequest.create({
        data: {
          agentId: agent.id,
          amount: body.amount,
          method: body.method,
          destination: body.destination,
          idempotencyKey: body.requestId
        }
      });
    });

    await clubAudit(prisma, {
      actorType: 'AGENT',
      actorId: agent.id,
      action: 'CLUB_AGENT_PAYOUT_REQUESTED',
      targetType: 'ClubAgentPayoutRequest',
      targetId: request.id,
      meta: { amount: body.amount, method: body.method }
    });

    return ok({ request, replay: false }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
