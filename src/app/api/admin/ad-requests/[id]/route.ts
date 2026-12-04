import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Review a sponsored ad. Staff with ads.review approve or reject; only root
 * marks it paid (the money is collected outside the platform) or ends it.
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireStaff();
    const body = (await readJson(req)) as { status?: string; reviewNote?: string | null };
    const status = body.status;
    if (!status || !['APPROVED', 'REJECTED', 'PAID', 'ENDED'].includes(status)) {
      throw new ApiError(400, 'حالة غير معروفة', 'BAD_STATUS');
    }
    const isRoot = Boolean(user.isRoot || user.role === 'ROOT_ADMIN');
    if (status === 'PAID' || status === 'ENDED') {
      if (!isRoot) throw new ApiError(403, 'تأكيد الدفع للمالك فقط', 'FORBIDDEN');
    } else {
      await requirePermission(user, 'ads.review');
    }

    const ad = await prisma.adRequest.findUnique({ where: { id: params.id } });
    if (!ad) throw new ApiError(404, 'الطلب مش موجود', 'NOT_FOUND');
    if (status === 'PAID' && ad.status !== 'APPROVED') {
      throw new ApiError(409, 'الطلب لازم يكون مقبول الأول', 'NOT_APPROVED');
    }

    const updated = await prisma.adRequest.update({
      where: { id: ad.id },
      data: {
        status: status as 'APPROVED' | 'REJECTED' | 'PAID' | 'ENDED',
        reviewNote: body.reviewNote === undefined ? ad.reviewNote : body.reviewNote,
        paidAt: status === 'PAID' ? new Date() : ad.paidAt
      }
    });
    await audit({
      actorId: user.id,
      action: 'CAMPAIGN_REVIEW',
      targetType: 'ad_request',
      targetId: ad.id,
      metadata: { business: ad.business, budgetEgp: ad.budgetEgp, status }
    });
    return ok({ ad: updated });
  } catch (e) {
    return handleError(e);
  }
}
