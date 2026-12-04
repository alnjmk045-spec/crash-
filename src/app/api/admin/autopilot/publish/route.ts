import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson, ApiError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { isSafeMediaUrl } from '@/lib/storage';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  draftId: z.string().min(1).optional(),
  mediaUrl: z.string().min(1).optional(),
  caption: z.string().trim().max(600).optional()
});

/**
 * Publishes an image post to the feed. Publishing is always a deliberate act:
 * the autopilot writes drafts, a person releases them.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await requirePermission(user, 'settings.write');

    const body = schema.parse(await readJson(req));

    let caption = body.caption ?? '';
    let mediaUrl = body.mediaUrl ?? '';
    let draftId: string | null = null;

    if (body.draftId) {
      const draft = await prisma.autopilotDraft.findUnique({ where: { id: body.draftId } });
      if (!draft) throw new ApiError(404, 'المسودة مش موجودة', 'DRAFT_NOT_FOUND');
      if (!draft.mediaUrl) throw new ApiError(409, 'المسودة لسه من غير صورة', 'DRAFT_HAS_NO_MEDIA');
      caption = caption || draft.caption;
      mediaUrl = draft.mediaUrl;
      draftId = draft.id;
    }

    if (!mediaUrl) return fail(422, 'محتاج صورة أو مسودة جاهزة', 'MEDIA_REQUIRED');
    if (!isSafeMediaUrl(mediaUrl)) return fail(422, 'رابط الصورة غير مسموح', 'UNSAFE_MEDIA');
    if (!caption.trim()) return fail(422, 'محتاج كابشن للمنشور', 'CAPTION_REQUIRED');

    const video = await prisma.video.create({
      data: {
        authorId: user.id,
        caption: caption.trim(),
        mediaKind: 'IMAGE',
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        provider: 'CLOUDINARY',
        playbackUrl: mediaUrl,
        thumbnailUrl: mediaUrl,
        durationSec: 0,
        language: 'ar',
        publishedAt: new Date()
      },
      select: { id: true }
    });

    if (draftId) {
      await prisma.autopilotDraft.update({
        where: { id: draftId },
        data: { status: 'PUBLISHED', videoId: video.id, publishedAt: new Date() }
      });
    }

    return ok({ videoId: video.id, url: `/v/${video.id}` });
  } catch (e) {
    return handleError(e);
  }
}
