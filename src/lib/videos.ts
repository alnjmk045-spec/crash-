import type { Prisma } from '@prisma/client';
import { prisma } from './db';

export const videoInclude = {
  author: {
    select: { id: true, username: true, role: true, isRoot: true, status: true, equippedFrame: true, profile: true }
  }
} satisfies Prisma.VideoInclude;

export type VideoWithAuthor = Prisma.VideoGetPayload<{ include: typeof videoInclude }>;

export function serializeVideo(v: VideoWithAuthor, extra?: Record<string, unknown>) {
  return {
    id: v.id,
    title: v.title,
    caption: v.caption,
    hashtags: v.hashtags,
    status: v.status,
    visibility: v.visibility,
    mediaKind: v.mediaKind,
    ctaLabel: v.ctaLabel,
    ctaHref: v.ctaHref,
    playbackUrl: v.playbackUrl,
    thumbnailUrl: v.thumbnailUrl,
    durationSec: v.durationSec,
    language: v.language,
    allowComments: v.allowComments,
    viewCount: v.viewCount,
    qualifiedViews: v.qualifiedViews,
    likeCount: v.likeCount,
    commentCount: v.commentCount,
    shareCount: v.shareCount,
    saveCount: v.saveCount,
    publishedAt: v.publishedAt,
    createdAt: v.createdAt,
    author: {
      id: v.author.id,
      username: v.author.username,
      role: v.author.role,
      displayName: v.author.profile?.displayName ?? v.author.username,
      avatarUrl: v.author.profile?.avatarUrl ?? null,
      equippedFrame: v.author.equippedFrame ?? null,
      isCreator: v.author.profile?.isCreator ?? false
    },
    ...extra
  };
}

/**
 * Accounts the owner signed up himself while testing the real signup flow.
 * They are his, not members: his test posts are not platform content either.
 * Add a username here if another one turns up.
 */
export const OWNER_SELF_USERNAMES = ['zoz'];

/**
 * The owner and staff are not content: a stranger's first look at the platform
 * should not be the owner's empty test post. Every public feed and discovery
 * surface reads its author filter from here, so the rule cannot drift between
 * the home feed, the shorts feed and the related list.
 */
export const PUBLIC_AUTHOR: Prisma.UserWhereInput = {
  role: { notIn: ['STAFF', 'ROOT_ADMIN'] },
  isRoot: false,
  username: { notIn: OWNER_SELF_USERNAMES },
  // A seeded filler account is not a person. Its videos, profile, channel and
  // place in any listing stay out of every public surface.
  seeded: false,
  // A deactivated account — a test sign-up we retired, a suspended member — has
  // no public content anywhere: feed, profile, channel, search or sitemap.
  status: 'ACTIVE'
};

/** Same rule as PUBLIC_AUTHOR, for a user row already in hand. */
export function isPublicAuthor(
  user:
    | {
        role?: string | null;
        isRoot?: boolean | null;
        username?: string | null;
        status?: string | null;
        seeded?: boolean | null;
      }
    | null
    | undefined
): boolean {
  if (!user) return false;
  if (user.seeded) return false;
  if (user.status && user.status !== 'ACTIVE') return false;
  if (user.isRoot) return false;
  if (user.role === 'STAFF' || user.role === 'ROOT_ADMIN') return false;
  if (user.username && OWNER_SELF_USERNAMES.includes(user.username)) return false;
  return true;
}

export function visibilityWhere(viewerId?: string | null): Prisma.VideoWhereInput {
  if (!viewerId) return { status: 'PUBLISHED', visibility: 'PUBLIC', author: PUBLIC_AUTHOR };
  return {
    status: 'PUBLISHED',
    OR: [
      { visibility: 'PUBLIC', author: PUBLIC_AUTHOR },
      // Your own videos stay yours to see while signed in.
      { authorId: viewerId }
    ]
  };
}

export async function decorateForViewer(videos: VideoWithAuthor[], viewerId?: string | null) {
  if (!viewerId || videos.length === 0) {
    return videos.map((v) => serializeVideo(v, { liked: false, saved: false, followingAuthor: false }));
  }
  const ids = videos.map((v) => v.id);
  const authorIds = [...new Set(videos.map((v) => v.authorId))];
  const [likes, saves, follows] = await Promise.all([
    prisma.like.findMany({ where: { userId: viewerId, videoId: { in: ids } }, select: { videoId: true } }),
    prisma.save.findMany({ where: { userId: viewerId, videoId: { in: ids } }, select: { videoId: true } }),
    prisma.follow.findMany({
      where: { followerId: viewerId, followingId: { in: authorIds } },
      select: { followingId: true }
    })
  ]);
  const likeSet = new Set(likes.map((l) => l.videoId));
  const saveSet = new Set(saves.map((s) => s.videoId));
  const followSet = new Set(follows.map((f) => f.followingId));
  return videos.map((v) =>
    serializeVideo(v, {
      liked: likeSet.has(v.id),
      saved: saveSet.has(v.id),
      followingAuthor: followSet.has(v.authorId)
    })
  );
}
