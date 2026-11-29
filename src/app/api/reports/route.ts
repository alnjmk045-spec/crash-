import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { reportSchema } from '@/lib/validation';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`report:${user.id}`, 10, 3600);
    const body = reportSchema.parse(await readJson(req));

    if (body.targetType === 'VIDEO') {
      const video = await prisma.video.findUnique({ where: { id: body.targetId }, select: { id: true } });
      if (!video) throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');
    }

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType: body.targetType,
        targetId: body.targetId,
        reason: body.reason,
        details: body.details,
        videoId: body.targetType === 'VIDEO' ? body.targetId : null
      }
    });
    return ok({ report }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
