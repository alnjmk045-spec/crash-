import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Creator Hub: channels, playlists and creator analytics.
 *
 * A "channel" is the existing member profile plus a creator flag, its published
 * videos, its public playlists and its follow graph. No new identity model, so
 * a creator's channel is always the same account members already follow.
 */

export const PLAYLIST_TITLE_MAX = 80;
export const PLAYLIST_DESC_MAX = 400;
export const MAX_PLAYLIST_ITEMS = 200;
export const MAX_PLAYLISTS = 50;

export const PLAYLIST_VISIBILITY = ['PUBLIC', 'UNLISTED', 'PRIVATE'] as const;
export type PlaylistVisibility = (typeof PLAYLIST_VISIBILITY)[number];

export const playlistSchema = z.object({
  title: z.string().trim().min(2).max(PLAYLIST_TITLE_MAX),
  description: z.string().trim().max(PLAYLIST_DESC_MAX).optional().or(z.literal('')),
  visibility: z.enum(PLAYLIST_VISIBILITY).default('PUBLIC')
});

export const playlistPatchSchema = playlistSchema.partial();

export const playlistItemSchema = z.object({ videoId: z.string().trim().min(1).max(64) });

/** Who may open a playlist. PRIVATE is owner-only, UNLISTED is link-only but readable. */
export function canViewPlaylist(args: { visibility: string; ownerId: string; viewerId?: string | null }): boolean {
  if (args.viewerId && args.viewerId === args.ownerId) return true;
  return args.visibility !== 'PRIVATE';
}

/** Likes + comments per 100 views, rounded to one decimal. Zero views is 0, never NaN. */
export function engagementRate(args: { views: number; likes: number; comments: number }): number {
  if (args.views <= 0) return 0;
  return Math.round(((args.likes + args.comments) / args.views) * 1000) / 10;
}

/** Percent change between two windows. A zero baseline reports 0, not infinity. */
export function growthPercent(previous: number, current: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function listPlaylists(ownerId: string, viewerId?: string | null) {
  return prisma.playlist.findMany({
    where: {
      ownerId,
      ...(viewerId === ownerId ? {} : { visibility: { in: ['PUBLIC', 'UNLISTED'] } })
    },
    orderBy: { updatedAt: 'desc' },
    take: MAX_PLAYLISTS
  });
}

export async function createPlaylist(userId: string, input: z.infer<typeof playlistSchema>) {
  const count = await prisma.playlist.count({ where: { ownerId: userId } });
  if (count >= MAX_PLAYLISTS) throw new ApiError(429, `الحد الأقصى ${MAX_PLAYLISTS} قائمة / Playlist limit reached`, 'PLAYLIST_LIMIT');
  return prisma.playlist.create({
    data: {
      ownerId: userId,
      title: input.title,
      description: input.description ? input.description : null,
      visibility: input.visibility
    }
  });
}

export async function getPlaylist(id: string, viewerId?: string | null) {
  const playlist = await prisma.playlist.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
      items: {
        orderBy: { position: 'asc' },
        include: {
          video: {
            select: {
              id: true, title: true, caption: true, thumbnailUrl: true, durationSec: true,
              viewCount: true, status: true, visibility: true, publishedAt: true
            }
          }
        }
      }
    }
  });
  if (!playlist) throw new ApiError(404, 'القائمة غير موجودة / Playlist not found', 'PLAYLIST_NOT_FOUND');
  if (!canViewPlaylist({ visibility: playlist.visibility, ownerId: playlist.ownerId, viewerId })) {
    throw new ApiError(404, 'القائمة غير موجودة / Playlist not found', 'PLAYLIST_NOT_FOUND');
  }
  // Only published videos are shown to visitors; the owner still sees drafts.
  const items = viewerId === playlist.ownerId ? playlist.items : playlist.items.filter((i) => i.video.status === 'PUBLISHED');
  return { ...playlist, items };
}

export async function addPlaylistItem(playlistId: string, userId: string, videoId: string) {
  const playlist = await prisma.playlist.findUnique({ where: { id: playlistId }, select: { id: true, ownerId: true, itemCount: true } });
  if (!playlist) throw new ApiError(404, 'القائمة غير موجودة / Playlist not found', 'PLAYLIST_NOT_FOUND');
  if (playlist.ownerId !== userId) throw new ApiError(403, 'القائمة ليست لك / Not your playlist', 'FORBIDDEN');
  if (playlist.itemCount >= MAX_PLAYLIST_ITEMS) throw new ApiError(429, `الحد الأقصى ${MAX_PLAYLIST_ITEMS} فيديو / Playlist is full`, 'PLAYLIST_FULL');

  const video = await prisma.video.findUnique({ where: { id: videoId }, select: { id: true, status: true, authorId: true } });
  if (!video) throw new ApiError(404, 'الفيديو غير موجود / Video not found', 'VIDEO_NOT_FOUND');
  // A creator can only add their own drafts; anyone's published video is fair game.
  if (video.status !== 'PUBLISHED' && video.authorId !== userId) {
    throw new ApiError(404, 'الفيديو غير موجود / Video not found', 'VIDEO_NOT_FOUND');
  }

  const existing = await prisma.playlistItem.findUnique({ where: { playlistId_videoId: { playlistId, videoId } } });
  if (existing) return { added: false, itemCount: playlist.itemCount };

  const last = await prisma.playlistItem.aggregate({ where: { playlistId }, _max: { position: true } });
  const [, updated] = await prisma.$transaction([
    prisma.playlistItem.create({ data: { playlistId, videoId, position: (last._max.position ?? 0) + 1 } }),
    prisma.playlist.update({ where: { id: playlistId }, data: { itemCount: { increment: 1 } } })
  ]);
  return { added: true, itemCount: updated.itemCount };
}

export async function removePlaylistItem(playlistId: string, userId: string, videoId: string) {
  const playlist = await prisma.playlist.findUnique({ where: { id: playlistId }, select: { id: true, ownerId: true } });
  if (!playlist) throw new ApiError(404, 'القائمة غير موجودة / Playlist not found', 'PLAYLIST_NOT_FOUND');
  if (playlist.ownerId !== userId) throw new ApiError(403, 'القائمة ليست لك / Not your playlist', 'FORBIDDEN');

  const item = await prisma.playlistItem.findUnique({ where: { playlistId_videoId: { playlistId, videoId } } });
  if (!item) return { removed: false };

  const [, updated] = await prisma.$transaction([
    prisma.playlistItem.delete({ where: { id: item.id } }),
    prisma.playlist.update({ where: { id: playlistId }, data: { itemCount: { decrement: 1 } } })
  ]);
  return { removed: true, itemCount: Math.max(0, updated.itemCount) };
}

export async function deletePlaylist(playlistId: string, userId: string) {
  const playlist = await prisma.playlist.findUnique({ where: { id: playlistId }, select: { id: true, ownerId: true } });
  if (!playlist) throw new ApiError(404, 'القائمة غير موجودة / Playlist not found', 'PLAYLIST_NOT_FOUND');
  if (playlist.ownerId !== userId) throw new ApiError(403, 'القائمة ليست لك / Not your playlist', 'FORBIDDEN');
  await prisma.playlist.delete({ where: { id: playlistId } });
  return { deleted: true };
}

export type DayPoint = { day: string; value: number };

/** Fill a date range with zeros so a chart never shows gaps as missing data. */
export function fillDays(rows: { day: string; value: number }[], days: number, now = new Date()): DayPoint[] {
  const map = new Map(rows.map((r) => [r.day, r.value]));
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    out.push({ day: key, value: map.get(key) || 0 });
  }
  return out;
}

/** Creator analytics over the last `days` days, all from real rows. */
export async function creatorAnalytics(userId: string, days = 30) {
  const now = new Date();
  const since = new Date(now.getTime() - days * 86_400_000);
  const prevSince = new Date(now.getTime() - days * 2 * 86_400_000);

  const [views, prevViews, likes, comments, followers, prevFollowers, videos] = await Promise.all([
    prisma.$queryRaw<{ day: Date; value: bigint }[]>`
      SELECT date_trunc('day', v."createdAt") AS day, COUNT(*)::bigint AS value
      FROM "ViewEvent" v JOIN "Video" d ON d.id = v."videoId"
      WHERE d."authorId" = ${userId} AND v."createdAt" >= ${since}
      GROUP BY 1 ORDER BY 1`,
    prisma.viewEvent.count({ where: { video: { authorId: userId }, createdAt: { gte: prevSince, lt: since } } }),
    prisma.like.count({ where: { video: { authorId: userId }, createdAt: { gte: since } } }),
    prisma.comment.count({ where: { video: { authorId: userId }, createdAt: { gte: since } } }),
    prisma.follow.count({ where: { followingId: userId, createdAt: { gte: since } } }),
    prisma.follow.count({ where: { followingId: userId, createdAt: { gte: prevSince, lt: since } } }),
    prisma.video.findMany({
      where: { authorId: userId, status: 'PUBLISHED' },
      orderBy: { viewCount: 'desc' },
      take: 5,
      select: { id: true, title: true, caption: true, thumbnailUrl: true, viewCount: true, likeCount: true, commentCount: true, publishedAt: true }
    })
  ]);

  const series = fillDays(
    views.map((r) => ({ day: new Date(r.day).toISOString().slice(0, 10), value: Number(r.value) })),
    days,
    now
  );
  const currentViews = series.reduce((sum, p) => sum + p.value, 0);

  return {
    days,
    series,
    totals: {
      views: currentViews,
      likes,
      comments,
      newFollowers: followers,
      engagementRate: engagementRate({ views: currentViews, likes, comments })
    },
    growth: {
      views: growthPercent(prevViews, currentViews),
      followers: growthPercent(prevFollowers, followers)
    },
    topVideos: videos
  };
}
