import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { permissionsFor } from '@/lib/rbac';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

const patchSchema = z.object({
  name: z.string().min(3).max(120).optional(),
  budgetCents: z.number().int().min(1000).optional(),
  status: z.enum(['ACTIVE', 'PAUSED', 'PENDING_REVIEW', 'REJECTED', 'COMPLETED']).optional(),
  reviewNote: z.string().max(500).optional()
});

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const perms = await permissionsFor(user);
    const campaign = await prisma.campaign.findUnique({
      where: { id: params.id },
      include: { advertiser: true, creatives: true }
    });
    if (!campaign) throw new ApiError(404, 'الحملة غير موجودة', 'NOT_FOUND');
    if (campaign.ownerId !== user.id && !user.isRoot && !perms.includes('ads.read')) {
      throw new ApiError(403, 'لا تملك صلاحية عرض هذه الحملة', 'FORBIDDEN');
    }

    const [impressions, qualified, clicks, spend] = await Promise.all([
      prisma.adEvent.count({ where: { campaignId: campaign.id, type: 'IMPRESSION' } }),
      prisma.adEvent.count({ where: { campaignId: campaign.id, type: 'QUALIFIED_VIEW' } }),
      prisma.adEvent.count({ where: { campaignId: campaign.id, type: 'CLICK' } }),
      prisma.adEvent.aggregate({ where: { campaignId: campaign.id }, _sum: { revenueCents: true } })
    ]);

    return ok({
      campaign,
      report: {
        impressions,
        qualifiedViews: qualified,
        clicks,
        ctr: impressions ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
        billedCents: spend._sum.revenueCents ?? 0,
        budgetCents: campaign.budgetCents,
        remainingCents: Math.max(0, campaign.budgetCents - campaign.spentCents)
      }
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const perms = await permissionsFor(user);
    const campaign = await prisma.campaign.findUnique({ where: { id: params.id } });
    if (!campaign) throw new ApiError(404, 'الحملة غير موجودة', 'NOT_FOUND');
    const isOwner = campaign.ownerId === user.id;
    const canReview = user.isRoot || perms.includes('ads.review');
    if (!isOwner && !canReview) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');

    const body = patchSchema.parse(await readJson(req));
    if (body.status && !canReview && !['PAUSED', 'ACTIVE'].includes(body.status)) {
      throw new ApiError(403, 'تغيير حالة المراجعة يتطلب صلاحية إعلانات', 'FORBIDDEN');
    }
    if (body.status === 'ACTIVE' && !canReview && campaign.status !== 'PAUSED') {
      throw new ApiError(409, 'لا يمكن تفعيل حملة لم تُعتمد بعد', 'NOT_APPROVED');
    }

    const updated = await prisma.campaign.update({
      where: { id: params.id },
      data: {
        name: body.name,
        budgetCents: body.budgetCents,
        status: body.status,
        reviewNote: body.reviewNote
      }
    });
    return ok({ campaign: updated });
  } catch (e) {
    return handleError(e);
  }
}
