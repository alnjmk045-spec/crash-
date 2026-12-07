import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { earnedToday } from '@/lib/points';
import { rewardedEnabled } from '@/lib/rewarded-surface';
import {
  admobPublicConfig,
  signRewardToken,
  REWARDED_POINTS,
  REWARDED_DAILY_CAP,
  REWARDED_MIN_INTERVAL_SEC
} from '@/lib/admob';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ads/rewarded
 * Current rewarded-ads status for the signed-in user.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const config = admobPublicConfig();
    const earned = await earnedToday(user.id, ['AD_REWARDED']).catch(() => 0);
    const last = await prisma.adRewardClaim.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true }
    });

    const cooldownUntil = last
      ? new Date(last.createdAt.getTime() + REWARDED_MIN_INTERVAL_SEC * 1000)
      : null;

    return ok({
      ...config,
      // Shipped off: the surface opens only when someone turns the setting on.
      enabled: await rewardedEnabled(),
      earnedToday: earned,
      remainingToday: Math.max(0, REWARDED_DAILY_CAP - earned),
      cooldownUntil: cooldownUntil && cooldownUntil > new Date() ? cooldownUntil.toISOString() : null,
      balance: user.pointsBalance
    });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * POST /api/ads/rewarded
 * Issues a short-lived signed `custom_data` token for the native rewarded ad.
 * Points are credited later, by Google's SSV callback — never here.
 */
export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`admob:token:${user.id}`, 30, 3600);

    if (!admobPublicConfig().configured) {
      throw new ApiError(503, 'إعلانات المكافأة غير مُهيّأة على الخادم', 'ADMOB_NOT_CONFIGURED');
    }

    const earned = await earnedToday(user.id, ['AD_REWARDED']).catch(() => 0);
    if (earned + REWARDED_POINTS > REWARDED_DAILY_CAP) {
      throw new ApiError(429, 'وصلت للحد اليومي لإعلانات المكافأة — عُد غدًا', 'DAILY_CAP_REACHED');
    }

    const last = await prisma.adRewardClaim.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true }
    });
    if (last) {
      const waitMs = last.createdAt.getTime() + REWARDED_MIN_INTERVAL_SEC * 1000 - Date.now();
      if (waitMs > 0) {
        throw new ApiError(
          429,
          `انتظر ${Math.ceil(waitMs / 1000)} ثانية قبل الإعلان التالي`,
          'COOLDOWN'
        );
      }
    }

    return ok({
      token: signRewardToken(user.id),
      pointsPerAd: REWARDED_POINTS,
      remainingToday: Math.max(0, REWARDED_DAILY_CAP - earned)
    });
  } catch (e) {
    return handleError(e);
  }
}
