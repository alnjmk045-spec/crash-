import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson, ApiError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { isSafeMediaUrl } from '@/lib/storage';
import { isInternalRoute, isSafeCtaLabel } from '@/lib/cta';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  draftId: z.string().min(1).optional(),
  mediaUrl: z.string().min(1).optional(),
  caption: z.string().trim().max(600).optional(),
  ctaLabel: z.string().trim().max(30).optional(),
  ctaHref: z.string().trim().max(200).optional()
});

/**
 * Publishes an image post to the feed. Publishing is always a deliberate act:
 * the autopilot writes drafts, a person releases them.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await requirePermission(user, 'videos.moderate');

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

    // The button is optional, but never half of one, and never a way out of the app.
    const ctaLabel = (body.ctaLabel ?? '').trim();
    const ctaHref = (body.ctaHref ?? '').trim();
    if (Boolean(ctaLabel) !== Boolean(ctaHref)) return fail(422, 'الزر محتاج نص ومسار مع بعض', 'CTA_INCOMPLETE');
    if (ctaLabel && !isSafeCtaLabel(ctaLabel)) return fail(422, 'نص الزر غير مناسب', 'CTA_LABEL_INVALID');
    if (ctaHref && !isInternalRoute(ctaHref)) return fail(422, 'مسار الزر لازم يكون جوه المنصة', 'CTA_NOT_INTERNAL');

    const video = await prisma.video.create({
      data: {
        authorId: user.id,
        caption: caption.trim(),
        mediaKind: 'IMAGE',
        ctaLabel: ctaLabel || null,
        ctaHref: ctaHref || null,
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
