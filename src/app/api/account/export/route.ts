import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { notificationsFromUser, privacyFromProfile, resolveTimezone } from '@/lib/account-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * A JSON copy of what the member owns on the platform: profile, settings,
 * community content and account history.
 *
 * Wallet, payment and payout records are deliberately not in this file — those
 * have their own statements on the wallet side, and copying balances into a
 * downloadable file would create a second, staler source of truth for money.
 */
export async function GET() {
  try {
    const me = await requireUser();
    await checkRateLimit(`account-export:${me.id}`, 5, 3600);

    const [profile, posts, comments, playlists, favorites, history, helpVotes, sessions, logins, activity] = await Promise.all([
      prisma.profile.findUnique({ where: { userId: me.id } }),
      prisma.post.findMany({
        where: { authorId: me.id },
        select: { id: true, title: true, body: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 500
      }),
      prisma.postComment.findMany({
        where: { authorId: me.id },
        select: { id: true, postId: true, body: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 500
      }),
      prisma.playlist.findMany({
        where: { ownerId: me.id },
        select: { id: true, title: true, createdAt: true, _count: { select: { items: true } } }
      }),
      prisma.favorite.count({ where: { userId: me.id } }),
      prisma.viewHistory.count({ where: { userId: me.id } }),
      prisma.helpArticleVote.count({ where: { userId: me.id } }),
      prisma.loginSession.count({ where: { userId: me.id, revokedAt: null } }),
      prisma.loginEvent.findMany({
        where: { userId: me.id },
        select: { ok: true, createdAt: true, country: true, ipMasked: true },
        orderBy: { createdAt: 'desc' },
        take: 200
      }),
      prisma.auditLog.findMany({
        where: { actorId: me.id },
        select: { action: true, targetType: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 500
      })
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        id: me.id,
        username: me.username,
        email: me.email,
        role: me.role,
        status: me.status,
        emailVerified: me.emailVerified,
        createdAt: me.createdAt.toISOString(),
        lastLoginAt: me.lastLoginAt ? me.lastLoginAt.toISOString() : null
      },
      profile: profile
        ? {
            displayName: profile.displayName,
            bio: profile.bio,
            avatarUrl: profile.avatarUrl,
            bannerUrl: profile.bannerUrl,
            website: profile.website,
            country: profile.country,
            isCreator: profile.isCreator,
            createdAt: profile.createdAt.toISOString()
          }
        : null,
      settings: {
        privacy: privacyFromProfile(profile),
        notifications: notificationsFromUser(me),
        language: profile?.language ?? 'ar',
        timezone: resolveTimezone(profile?.timezone)
      },
      community: {
        posts,
        comments,
        playlists,
        favoritesCount: favorites,
        viewHistoryCount: history,
        helpVotesCount: helpVotes
      },
      security: {
        activeSessions: sessions,
        loginEvents: logins.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }))
      },
      activity: activity.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
      note: {
        ar: 'ملف الحساب ده بيغطي بياناتك الشخصية وإعداداتك ومحتواك. كشوف المحفظة والمعاملات والسحوبات بتتصدّر من صفحة المحفظة.',
        en: 'This file covers your profile, settings and content. Wallet, transaction and withdrawal statements are exported from the wallet pages.'
      }
    };

    return ok(payload, {
      headers: { 'content-disposition': 'attachment; filename="fortress-account-export.json"' }
    });
  } catch (e) {
    return handleError(e);
  }
}
