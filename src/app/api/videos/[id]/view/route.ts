import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { viewSchema } from '@/lib/validation';
import { isQualifiedView, viewerKey, bucketFor, hashIp, looksLikeViewFarming } from '@/lib/antifraud';
import { checkRateLimit } from '@/lib/rate-limit';
import { isPrismaUniqueError, awardPoints, earnedToday, POINTS_RULES } from '@/lib/points';
import { creditReferrerForActivity } from '@/lib/referral';

export const runtime = 'nodejs';

type Params = { params: { id: string } };

export async function POST(req: Request, { params }: Params) {
  try {
    const viewer = await getCurrentUser();
    const ip = clientIp(req);
    const ua = req.headers.get('user-agent') || '';
    await checkRateLimit(`view:${viewer?.id ?? hashIp(ip)}`, 120, 60);

    const video = await prisma.video.findUnique({
      where: { id: params.id },
      select: { id: true, authorId: true, status: true, visibility: true }
    });
    if (!video || video.status !== 'PUBLISHED') throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');
    if (video.visibility === 'PRIVATE' && video.authorId !== viewer?.id) {
      throw new ApiError(403, 'فيديو خاص', 'PRIVATE_VIDEO');
    }

    const { watchedSeconds } = viewSchema.parse(await readJson(req));
    const qualified = isQualifiedView({
      watchedSeconds,
      viewerId: viewer?.id,
      authorId: video.authorId,
      userAgent: ua
    });

    // IP-level farming detection.
    const ipHash = hashIp(ip);
    const recent = await prisma.viewEvent.count({
      where: { ipHash, createdAt: { gte: new Date(Date.now() - 60_000) } }
    });
    if (looksLikeViewFarming(recent)) {
      return ok({ counted: false, qualified: false, reason: 'FRAUD_SUSPECTED' });
    }

    try {
      await prisma.$transaction(async (tx) => {
        await tx.viewEvent.create({
          data: {
            videoId: video.id,
            userId: viewer?.id,
            viewerKey: viewerKey(viewer?.id, ip, ua),
            watchedSeconds,
            qualified,
            ipHash,
            bucket: bucketFor(new Date())
          }
        });
        await tx.video.update({
          where: { id: video.id },
          data: {
            viewCount: { increment: 1 },
            ...(qualified ? { qualifiedViews: { increment: 1 } } : {})
          }
        });
      });
    } catch (e) {
      if (isPrismaUniqueError(e)) return ok({ counted: false, qualified: false, reason: 'DUPLICATE_BUCKET' });
      throw e;
    }

    // Reward the viewer for a genuine watch. One reward per video per day,
    // capped daily so nobody can farm points by looping the same clip.
    let awarded = 0;
    if (qualified && viewer) {
      const day = new Date().toISOString().slice(0, 10);
      const today = await earnedToday(viewer.id, ['VIDEO_WATCHED']).catch(() => 0);
      if (today + POINTS_RULES.VIDEO_WATCHED <= POINTS_RULES.MAX_DAILY_WATCH_POINTS) {
        try {
          const res = await awardPoints({
            userId: viewer.id,
            amount: POINTS_RULES.VIDEO_WATCHED,
            reason: 'VIDEO_WATCHED',
            refType: 'video',
            refId: video.id,
            idempotencyKey: `watch:${viewer.id}:${video.id}:${day}`,
            boost: true
          });
          if (!res.duplicate) awarded = res.amount;
        } catch {
          /* points are best-effort; a view still counts */
        }
      }

      // A real watch is proof the invited account is a person, so this is the
      // moment the inviter's "active" bonus is unlocked. Idempotent.
      if (qualified) {
        await creditReferrerForActivity(viewer.id).catch(() => null);
      }
    }

    return ok({ counted: true, qualified, pointsAwarded: awarded });
  } catch (e) {
    return handleError(e);
  }
}
