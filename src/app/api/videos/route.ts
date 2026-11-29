import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { videoCreateSchema } from '@/lib/validation';
import { videoInclude, visibilityWhere, decorateForViewer } from '@/lib/videos';
import { isSafeMediaUrl, storageConfigured } from '@/lib/storage';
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

    const where = {
      ...visibilityWhere(viewer?.id),
      ...(q
        ? {
            OR: [
              { caption: { contains: q, mode: 'insensitive' as const } },
              { hashtags: { has: q.replace(/^#/, '') } }
            ]
          }
        : {})
    };

    const videos = await prisma.video.findMany({
      where,
      include: videoInclude,
      orderBy: sort === 'latest' ? { publishedAt: 'desc' } : [{ viewCount: 'desc' }, { likeCount: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
    });

    const hasMore = videos.length > limit;
    const page = hasMore ? videos.slice(0, limit) : videos;
    return ok({
      items: await decorateForViewer(page, viewer?.id),
      nextCursor: hasMore ? page[page.length - 1]?.id : null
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

    const video = await prisma.video.create({
      data: {
        authorId: user.id,
        caption: body.caption,
        hashtags: body.hashtags,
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
        status: 'PUBLISHED',
        publishedAt: new Date()
      },
      include: videoInclude
    });

    await awardPoints({
      userId: user.id,
      amount: POINTS_RULES.VIDEO_PUBLISHED,
      reason: 'VIDEO_PUBLISHED',
      refType: 'video',
      refId: video.id,
      idempotencyKey: `video-published:${video.id}`
    }).catch(() => null);

    // Moderation awareness: the owner sees every new clip the moment it lands.
    await alertAdmins({
      kind: 'VIDEO',
      title: `فيديو جديد من @${user.username}`,
      body: (body.caption || 'بدون وصف').slice(0, 160),
      link: `/v/${video.id}`,
      excludeUserIds: [user.id]
    });

    return ok({ video: await decorateForViewer([video], user.id).then((v) => v[0]) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
