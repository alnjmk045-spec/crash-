import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { appUrl } from '@/lib/telegram';
import { verificationMailReachable } from '@/lib/email';
import { referralStats, REFERRAL_SIGNUP_POINTS, REFERRAL_VERIFIED_POINTS, REFERRAL_ACTIVE_POINTS, REFERRAL_JOINEE_POINTS, REFERRAL_MONTHLY_CAP } from '@/lib/referral';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The signed-in user's invite dashboard: code, link, performance, recent joins. */
export async function GET() {
  try {
    const user = await requireUser();
    const stats = await referralStats(user.id);

    const recent = await prisma.user.findMany({
      where: { referredById: user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        username: true,
        createdAt: true,
        profile: { select: { displayName: true, avatarUrl: true, country: true } },
        _count: { select: { videos: true, views: true } }
      }
    });

    return ok({
      ...stats,
      link: appUrl(`/join/${stats.code}`),
      rewards: {
        signup: REFERRAL_SIGNUP_POINTS,
        verified: REFERRAL_VERIFIED_POINTS,
        active: REFERRAL_ACTIVE_POINTS,
        joinBonus: REFERRAL_JOINEE_POINTS,
        monthlyCap: REFERRAL_MONTHLY_CAP
      },
      // The invite pays on verification, so a deployment with no mail provider
      // can pay nothing. The surface must not print a number it cannot pay.
      verificationAvailable: verificationMailReachable(),
      recent: recent.map((r) => ({
        id: r.id,
        username: r.username,
        displayName: r.profile?.displayName ?? r.username,
        avatarUrl: r.profile?.avatarUrl ?? null,
        country: r.profile?.country ?? null,
        joinedAt: r.createdAt,
        isActive: r._count.videos > 0 || r._count.views > 0
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
