import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { reportSchema } from '@/lib/validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { alertAdmins } from '@/lib/admin-alerts';

export const runtime = 'nodejs';

/**
 * Create a report for a video, comment, user or ad campaign.
 * - Validates that the target actually exists.
 * - Prevents the same user spamming duplicate open reports for the same target.
 * - Stores the parent video id for comment reports so moderators can jump to it.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`report:${user.id}`, 10, 3600);
    const body = reportSchema.parse(await readJson(req));

    let videoId: string | null = null;

    switch (body.targetType) {
      case 'VIDEO': {
        const video = await prisma.video.findUnique({ where: { id: body.targetId }, select: { id: true } });
        if (!video) throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');
        videoId = video.id;
        break;
      }
      case 'COMMENT': {
        const comment = await prisma.comment.findUnique({
          where: { id: body.targetId },
          select: { id: true, videoId: true }
        });
        if (!comment) throw new ApiError(404, 'التعليق غير موجود', 'NOT_FOUND');
        videoId = comment.videoId;
        break;
      }
      case 'USER': {
        const target = await prisma.user.findUnique({ where: { id: body.targetId }, select: { id: true } });
        if (!target) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
        break;
      }
      case 'CAMPAIGN': {
        const campaign = await prisma.campaign.findUnique({ where: { id: body.targetId }, select: { id: true } });
        if (!campaign) throw new ApiError(404, 'الحملة غير موجودة', 'NOT_FOUND');
        break;
      }
    }

    // One open report per user per target — repeat taps shouldn't create noise.
    const existing = await prisma.report.findFirst({
      where: {
        reporterId: user.id,
        targetType: body.targetType,
        targetId: body.targetId,
        status: 'OPEN'
      },
      select: { id: true }
    });
    if (existing) {
      return ok({ report: { id: existing.id }, duplicate: true }, { status: 200 });
    }

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType: body.targetType,
        targetId: body.targetId,
        reason: body.reason,
        details: body.details,
        videoId
      }
    });
    await alertAdmins({
      kind: 'REPORT',
      title: `بلاغ جديد على ${body.targetType} من @${user.username}`,
      body: `السبب: ${body.reason}${body.details ? ` · ${body.details.slice(0, 160)}` : ''}`,
      link: '/admin/reports',
      excludeUserIds: [user.id]
    });

    return ok({ report }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
