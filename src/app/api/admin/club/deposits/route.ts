import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';
import { accrueCommission } from '@/lib/club/agents';
import { creditClubWallet } from '@/lib/club/wallet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  id: z.string().min(1),
  action: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().trim().max(300).optional()
});

export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'payouts.review');
    const status = new URL(req.url).searchParams.get('status');
    const where = status && ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(status) ? { status: status as 'PENDING' } : {};
    const rows = await prisma.clubDepositRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        account: { select: { id: true, username: true, email: true, country: true, kycStatus: true, agentId: true } }
      }
    });
    return ok({ requests: rows });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Approving a deposit is the only place test or real credit enters the Club
 * wallet. It is written in one transaction with the ledger row, the request
 * status change and the agent commission so the four can never disagree.
 * Re-approving an already approved request is a no-op (idempotent).
 */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'payouts.review');
    const body = schema.parse(await readJson(req));

    const request = await prisma.clubDepositRequest.findUnique({ where: { id: body.id } });
    if (!request) throw new ApiError(404, 'الطلب غير موجود / Request not found', 'NOT_FOUND');
    if (request.status !== 'PENDING') {
      return ok({ request, alreadyReviewed: true });
    }

    if (body.action === 'REJECT') {
      const updated = await prisma.clubDepositRequest.update({
        where: { id: request.id },
        data: {
          status: 'REJECTED',
          reviewedBy: actor.id,
          reviewedAt: new Date(),
          rejectionReason: body.reason?.trim() || 'Rejected by staff'
        }
      });
      await clubAudit(prisma, {
        actorType: 'ADMIN',
        actorId: actor.id,
        action: 'CLUB_DEPOSIT_REJECTED',
        targetType: 'ClubDepositRequest',
        targetId: request.id,
        meta: { amount: request.amount, reason: body.reason ?? null }
      });
      return ok({ request: updated });
    }

    const result = await prisma.$transaction(async (tx) => {
      const txRow = await creditClubWallet(tx, request.accountId, request.amount, {
        type: 'DEPOSIT',
        refType: 'club_deposit',
        refId: request.id,
        idempotencyKey: `deposit:${request.id}`,
        note: `Deposit approved (${request.method})`
      });
      const updated = await tx.clubDepositRequest.update({
        where: { id: request.id },
        data: {
          status: 'APPROVED',
          reviewedBy: actor.id,
          reviewedAt: new Date(),
          creditedTxId: txRow.id
        }
      });
      if (request.agentId) {
        await accrueCommission(tx, {
          agentId: request.agentId,
          accountId: request.accountId,
          depositId: request.id,
          depositAmount: request.amount
        });
      }
      return { request: updated, tx: txRow };
    });

    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_DEPOSIT_APPROVED',
      targetType: 'ClubDepositRequest',
      targetId: request.id,
      meta: { amount: request.amount, agentId: request.agentId ?? null }
    });
    return ok(result);
  } catch (e) {
    return handleError(e);
  }
}
