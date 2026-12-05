import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';
import { settleWithdrawalApproved, settleWithdrawalRejected } from '@/lib/club/wallet';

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
    const rows = await prisma.clubWithdrawalRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        account: { select: { id: true, username: true, email: true, country: true, kycStatus: true } }
      }
    });
    return ok({ requests: rows });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Funds were already moved to `locked` when the player asked to withdraw, so
 * approval only releases the hold and rejection returns it. Either way the
 * wallet row and the ledger row change in the same transaction.
 */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'payouts.review');
    const body = schema.parse(await readJson(req));

    const request = await prisma.clubWithdrawalRequest.findUnique({ where: { id: body.id } });
    if (!request) throw new ApiError(404, 'الطلب غير موجود / Request not found', 'NOT_FOUND');
    if (request.status !== 'PENDING') {
      return ok({ request, alreadyReviewed: true });
    }
    if (!request.txId) {
      throw new ApiError(422, 'لا يوجد قيد مرتبط بالطلب / Request has no ledger entry', 'CLUB_MISSING_TX');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.action === 'APPROVE') {
        await settleWithdrawalApproved(tx, request.accountId, request.amount, request.txId!);
        return tx.clubWithdrawalRequest.update({
          where: { id: request.id },
          data: { status: 'APPROVED', reviewedBy: actor.id, reviewedAt: new Date() }
        });
      }
      await settleWithdrawalRejected(tx, request.accountId, request.amount, request.txId!, body.reason?.trim() || 'Rejected by staff');
      return tx.clubWithdrawalRequest.update({
        where: { id: request.id },
        data: {
          status: 'REJECTED',
          reviewedBy: actor.id,
          reviewedAt: new Date(),
          rejectionReason: body.reason?.trim() || 'Rejected by staff'
        }
      });
    });

    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: body.action === 'APPROVE' ? 'CLUB_WITHDRAWAL_APPROVED' : 'CLUB_WITHDRAWAL_REJECTED',
      targetType: 'ClubWithdrawalRequest',
      targetId: request.id,
      meta: { amount: request.amount, reason: body.reason ?? null }
    });
    return ok({ request: updated });
  } catch (e) {
    return handleError(e);
  }
}
