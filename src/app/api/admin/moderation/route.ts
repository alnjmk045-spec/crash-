import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Content moderation (directive section 6, item 18).
 *
 * One queue for everything that needs a human before it is visible: uploads
 * waiting for review, comments, and open reports on content. Video decisions go
 * through the existing /api/admin/videos endpoint so the publish reward and the
 * author notification keep working; comments are decided here.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'videos.read');

    const [pending, comments, reportCounts, oldest] = await Promise.all([
      prisma.video.findMany({
        where: { status: 'DRAFT' },
        orderBy: { createdAt: 'asc' },
        take: 40,
        include: { author: { select: { username: true, profile: { select: { displayName: true } } } } }
      }),
      prisma.comment.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { user: { select: { username: true } }, video: { select: { id: true, title: true } } }
      }),
      prisma.report.groupBy({ by: ['targetType'], where: { status: 'OPEN' }, _count: { _all: true } }),
      prisma.video.findFirst({ where: { status: 'DRAFT' }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } })
    ]);

    const perms = await permissionsFor(actor);
    return ok({
      canModerateVideos: hasPermission({ ...actor, permissions: perms }, 'videos.moderate'),
      canModerateComments: hasPermission({ ...actor, permissions: perms }, 'comments.moderate'),
      pending: pending.map((v) => ({
        id: v.id,
        title: v.title,
        caption: v.caption.slice(0, 140),
        author: v.author.profile?.displayName ?? v.author.username,
        mediaKind: v.mediaKind,
        durationSec: v.durationSec,
        createdAt: v.createdAt.toISOString(),
        ageHours: Math.floor((Date.now() - v.createdAt.getTime()) / 3600_000)
      })),
      oldestPendingHours: oldest ? Math.floor((Date.now() - oldest.createdAt.getTime()) / 3600_000) : null,
      comments: comments.map((c) => ({
        id: c.id,
        body: c.body.slice(0, 200),
        hidden: c.hidden,
        username: c.user.username,
        videoId: c.video.id,
        videoTitle: c.video.title,
        createdAt: c.createdAt.toISOString()
      })),
      reports: reportCounts.map((r) => ({ targetType: r.targetType, count: r._count._all }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Hide or restore a comment. Hiding is reversible; nothing is deleted. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'comments.moderate');
    const body = await readJson<Record<string, unknown>>(req);
    const ip = clientIp(req);

    const commentId = z.string().min(1).parse(body.commentId);
    const hidden = z.boolean().parse(body.hidden);
    const note = typeof body.note === 'string' ? body.note.slice(0, 300) : undefined;

    const comment = await prisma.comment.findUnique({ where: { id: commentId }, select: { id: true, userId: true, videoId: true } });
    if (!comment) throw new ApiError(404, 'التعليق غير موجود', 'NOT_FOUND');

    await prisma.comment.update({ where: { id: commentId }, data: { hidden } });
    await audit({ actorId: actor.id, action: 'VIDEO_MODERATE', targetType: 'comment', targetId: commentId, metadata: { hidden, note, videoId: comment.videoId }, ip });
    return ok({ updated: true, hidden });
  } catch (e) {
    return handleError(e);
  }
}
