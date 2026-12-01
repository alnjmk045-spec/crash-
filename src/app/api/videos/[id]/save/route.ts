import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, ApiError } from '@/lib/http';
import { isPrismaUniqueError } from '@/lib/points';

export const runtime = 'nodejs';

type Params = { params: { id: string } };

export async function POST(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await checkRateLimit(`videos-id-save:${user.id}`, 120, 60);
    const video = await prisma.video.findUnique({ where: { id: params.id }, select: { id: true, status: true } });
    if (!video || video.status !== 'PUBLISHED') throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');

    const existing = await prisma.save.findUnique({
      where: { userId_videoId: { userId: user.id, videoId: video.id } }
    });
    if (existing) {
      await prisma.$transaction([
        prisma.save.delete({ where: { id: existing.id } }),
        prisma.video.update({ where: { id: video.id }, data: { saveCount: { decrement: 1 } } })
      ]);
      return ok({ saved: false });
    }
    try {
      await prisma.$transaction([
        prisma.save.create({ data: { userId: user.id, videoId: video.id } }),
        prisma.video.update({ where: { id: video.id }, data: { saveCount: { increment: 1 } } })
      ]);
    } catch (e) {
      if (isPrismaUniqueError(e)) return ok({ saved: true, duplicate: true });
      throw e;
    }
    return ok({ saved: true });
  } catch (e) {
    return handleError(e);
  }
}
