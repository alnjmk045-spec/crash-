import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { creativeSchema } from '@/lib/validation';
import { isSafeMediaUrl } from '@/lib/storage';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`ads-creatives:${user.id}`, 30, 3600);
    const body = creativeSchema.parse(await readJson(req));
    const campaign = await prisma.campaign.findUnique({ where: { id: body.campaignId } });
    if (!campaign) throw new ApiError(404, 'الحملة غير موجودة', 'NOT_FOUND');
    if (campaign.ownerId !== user.id && !user.isRoot) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    if (!isSafeMediaUrl(body.mediaUrl)) throw new ApiError(422, 'رابط الوسائط غير معتمد', 'UNSAFE_URL');
    if (body.thumbnailUrl && !isSafeMediaUrl(body.thumbnailUrl)) {
      throw new ApiError(422, 'رابط الصورة غير معتمد', 'UNSAFE_URL');
    }

    const creative = await prisma.adCreative.create({
      data: {
        campaignId: body.campaignId,
        type: body.type,
        headline: body.headline,
        body: body.body,
        mediaUrl: body.mediaUrl,
        thumbnailUrl: body.thumbnailUrl,
        ctaText: body.ctaText,
        ctaUrl: body.ctaUrl
      }
    });
    return ok({ creative }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
