import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { videoCreateSchema } from '@/lib/validation';
import { videoInclude, visibilityWhere, decorateForViewer } from '@/lib/videos';
import { isSafeMediaUrl, storageConfigured } from '@/lib/storage';
import { checkVideoUpload } from '@/lib/video-upload';
import { CTA_LABEL_MAX, isInternalRoute, isSafeCtaLabel } from '@/lib/cta';
import { hasPermission, permissionsFor } from '@/lib/rbac';
import { getSettings } from '@/lib/settings';
import { awardPoints, POINTS_RULES } from '@/lib/points';
import { alertAdmins } from '@/lib/admin-alerts';
import { announceVideo } from '@/lib/autopilot';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const viewer = await getCurrentUser();
    const url = new URL(req.url);
    const sort = url.searchParams.get('sort') === 'latest' ? 'latest' : 'trending';
    const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 12)));
    const cursor = url.searchParams.get('cursor');

    // `unseen=1` — never show a clip this viewer has already watched.
    // `exclude=a,b,c` — device-local history for guests (and an instant hide
    // for signed-in users before the next round-trip).
    const unseen = url.searchParams.get('unseen') === '1';
    const exclude = (url.searchParams.get('exclude') || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length < 64)
      .slice(0, 200);

    const base: Record<string, unknown> = {
      ...visibilityWhere(viewer?.id),
      ...(q
        ? {
            OR: [
              { caption: { contains: q, mode: 'insensitive' as const } },
              { hashtags: { has: q.replace(/^#/, '') } }
            ]
          }
        : {}),
      ...(exclude.length ? { id: { notIn: exclude } } : {})
    };

    const watchedFilter =
      unseen && viewer?.id ? { views: { none: { userId: viewer.id } } } : {};

    const orderBy =
      sort === 'latest'
        ? ({ publishedAt: 'desc' } as const)
        : ([{ viewCount: 'desc' }, { likeCount: 'desc' }] as const);

    const query = (where: Record<string, unknown>, take: number) =>
      prisma.video.findMany({
        where: where as never,
        include: videoInclude,
        orderBy: orderBy as never,
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
      });

    let videos = await query({ ...base, ...watchedFilter }, limit + 1);

    // A brand-new viewer who has already seen everything would otherwise get an
    // empty feed. Top the page up with previously-watched clips instead of
    // showing a dead end — the client still hides the ones it knows about.
    if (unseen && !cursor && videos.length < 4) {
      const seenIds = videos.map((v) => v.id);
      const topUp = await query(
        { ...base, ...(seenIds.length ? { id: { notIn: [...exclude, ...seenIds] } } : {}) },
        limit + 1 - videos.length
      );
      videos = [...videos, ...topUp];
    }

    const hasMore = videos.length > limit;
    const page = hasMore ? videos.slice(0, limit) : videos;
    return ok({
      items: await decorateForViewer(page, viewer?.id),
      nextCursor: hasMore ? page[page.length - 1]?.id : null,
      unseen: unseen && Boolean(viewer?.id)
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`upload:${user.id}`, 10, 3600);

    const settings = await getSettings();
    if (!settings.uploadsEnabled) throw new ApiError(403, 'رفع الفيديوهات متوقف حاليًا', 'UPLOADS_DISABLED');

    const body = videoCreateSchema.parse(await readJson(req));
    if (!isSafeMediaUrl(body.playbackUrl)) {
      throw new ApiError(422, 'رابط الفيديو يجب أن يكون من مزود تخزين معتمد (Cloudinary/Mux)', 'UNSAFE_URL');
    }
    if (body.thumbnailUrl && !isSafeMediaUrl(body.thumbnailUrl)) {
      throw new ApiError(422, 'رابط الصورة المصغرة غير معتمد', 'UNSAFE_URL');
    }
    // Only require local storage credentials when the caller relies on us to
    // host the file. A video that already lives on an approved provider
    // (uploaded straight to Cloudinary/Mux) can be published without keys.
    if (!storageConfigured() && !body.playbackUrl) {
      throw new ApiError(
        503,
        'خدمة تخزين الفيديو غير مُعدّة. أضف مفاتيح Cloudinary في متغيرات البيئة.',
        'STORAGE_NOT_CONFIGURED'
      );
    }

    // The button is optional, but when it exists both halves must be valid and
    // the destination has to be a section the app actually ships.
    const ctaLabel = body.ctaLabel?.trim() || undefined;
    const ctaHref = body.ctaHref?.trim() || undefined;
    if (Boolean(ctaLabel) !== Boolean(ctaHref)) {
      throw new ApiError(422, 'زر البوست محتاج عنوان ومسار مع بعض.', 'CTA_INCOMPLETE');
    }
    if (ctaLabel && ctaHref) {
      if (!isSafeCtaLabel(ctaLabel)) {
        throw new ApiError(422, `عنوان الزر لازم يكون من حرفين إلى ${CTA_LABEL_MAX} حرف.`, 'CTA_LABEL');
      }
      if (!isInternalRoute(ctaHref)) {
        throw new ApiError(422, 'مسار الزر لازم يكون صفحة موجودة في المنصة.', 'CTA_ROUTE');
      }
    }

    // Video limits. The free storage tier is shared with every image the
    // platform hosts, so an oversized or over-long clip is refused here with a
    // message that says what to change.
    if (body.mediaKind === 'VIDEO') {
      const check = checkVideoUpload({
        url: body.playbackUrl,
        durationSec: body.durationSec,
        sizeBytes: body.sizeBytes
      });
      if (!check.ok) throw new ApiError(422, check.message, `UPLOAD_${check.code}`);
    }

    // Uploads land as drafts and wait for a moderator, except for the
    // moderator's own upload, which would otherwise sit in their own queue.
    const perms = await permissionsFor(user);
    const canPublish = hasPermission({ ...user, permissions: perms }, 'videos.moderate');
    const status = canPublish ? 'PUBLISHED' : 'DRAFT';
    const now = new Date();

    const video = await prisma.video.create({
      data: {
        authorId: user.id,
        title: body.title?.trim() || null,
        caption: body.caption,
        hashtags: body.hashtags,
        mediaKind: body.mediaKind,
        ctaLabel: ctaLabel ?? null,
        ctaHref: ctaHref ?? null,
        visibility: body.visibility,
        provider: body.provider,
        providerAssetId: body.providerAssetId,
        playbackUrl: body.playbackUrl,
        thumbnailUrl: body.thumbnailUrl,
        durationSec: body.durationSec,
        width: body.width,
        height: body.height,
        sizeBytes: body.sizeBytes,
        language: body.language,
        allowComments: body.allowComments,
        status,
        publishedAt: canPublish ? now : null
      },
      include: videoInclude
    });

    if (canPublish) {
      await awardPoints({
        userId: user.id,
        amount: POINTS_RULES.VIDEO_PUBLISHED,
        reason: 'VIDEO_PUBLISHED',
        refType: 'video',
        refId: video.id,
        idempotencyKey: `video-published:${video.id}`
      }).catch(() => null);

      // Tell the people who can amplify a post that a new one is live.
      await announceVideo(video.id).catch(() => null);

      await alertAdmins({
        kind: 'VIDEO',
        title: `فيديو جديد من @${user.username}`,
        body: (body.caption || 'بدون وصف').slice(0, 160),
        link: `/v/${video.id}`,
        excludeUserIds: [user.id]
      });
    } else {
      // Review queue: the staff member who can publish it hears about it now
      // instead of finding it later.
      await alertAdmins({
        kind: 'VIDEO',
        title: `محتوى جديد بانتظار المراجعة من @${user.username}`,
        body: (body.title || body.caption || 'بدون وصف').slice(0, 160),
        link: '/admin/videos?status=DRAFT',
        excludeUserIds: [user.id]
      }).catch(() => null);
    }

    return ok(
      { video: await decorateForViewer([video], user.id).then((v) => v[0]), status },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}
