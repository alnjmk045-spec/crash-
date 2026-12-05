import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Favorites and Recently Viewed.
 *
 * Both lists are per-member and private. `href` is always an internal route:
 * assertInternalHref rejects anything that could send a member off-platform or
 * open a javascript: URL, because these strings are rendered as links.
 */

export const FAVORITE_KINDS = ['video', 'post', 'article', 'game', 'creator'] as const;
export type FavoriteKind = (typeof FAVORITE_KINDS)[number];

export const HISTORY_KINDS = ['video', 'post', 'article', 'game', 'creator', 'space'] as const;
export type HistoryKind = (typeof HISTORY_KINDS)[number];

export const MAX_TITLE = 160;
export const HISTORY_KEEP = 200;

export const favoriteSchema = z.object({
  kind: z.enum(FAVORITE_KINDS),
  targetId: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(MAX_TITLE),
  href: z.string().trim().min(2).max(400)
});

export const historySchema = z.object({
  kind: z.enum(HISTORY_KINDS),
  targetId: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(MAX_TITLE),
  href: z.string().trim().min(2).max(400)
});

/** Only same-origin, absolute-path links are stored. */
export function isInternalHref(href: string): boolean {
  if (!href.startsWith('/')) return false;
  if (href.startsWith('//')) return false;
  if (href.includes('\\')) return false;
  if (/[\u0000-\u001f]/.test(href)) return false;
  return true;
}

export function assertInternalHref(href: string): string {
  if (!isInternalHref(href)) throw new ApiError(422, 'رابط غير صالح / Invalid link', 'BAD_HREF');
  return href;
}

/** Toggle a favorite. Returns the new state so the button can render it. */
export async function toggleFavorite(userId: string, input: z.infer<typeof favoriteSchema>) {
  const href = assertInternalHref(input.href);
  const existing = await prisma.favorite.findUnique({
    where: { userId_kind_targetId: { userId, kind: input.kind, targetId: input.targetId } }
  });
  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
    return { favorited: false };
  }
  await prisma.favorite.create({
    data: { userId, kind: input.kind, targetId: input.targetId, title: input.title, href }
  });
  return { favorited: true };
}

export async function isFavorited(userId: string | null | undefined, kind: FavoriteKind, targetId: string) {
  if (!userId) return false;
  const row = await prisma.favorite.findUnique({ where: { userId_kind_targetId: { userId, kind, targetId } } });
  return Boolean(row);
}

export async function listFavorites(userId: string, kind?: FavoriteKind, take = 50) {
  return prisma.favorite.findMany({
    where: { userId, ...(kind ? { kind } : {}) },
    orderBy: { createdAt: 'desc' },
    take: Math.min(Math.max(take, 1), 100)
  });
}

/** Upsert one "recently viewed" row per item, then prune old rows past the cap. */
export async function recordView(userId: string, input: z.infer<typeof historySchema>) {
  const href = assertInternalHref(input.href);
  const row = await prisma.viewHistory.upsert({
    where: { userId_kind_targetId: { userId, kind: input.kind, targetId: input.targetId } },
    create: { userId, kind: input.kind, targetId: input.targetId, title: input.title, href },
    update: { title: input.title, href, viewedAt: new Date() }
  });

  // Cheap prune: keep the list bounded without a per-write count query.
  const total = await prisma.viewHistory.count({ where: { userId } });
  if (total > HISTORY_KEEP) {
    const keep = await prisma.viewHistory.findMany({
      where: { userId },
      orderBy: { viewedAt: 'desc' },
      take: HISTORY_KEEP,
      select: { id: true }
    });
    await prisma.viewHistory.deleteMany({ where: { userId, id: { notIn: keep.map((k) => k.id) } } });
  }
  return row;
}

export async function listHistory(userId: string, kind?: HistoryKind, take = 60) {
  return prisma.viewHistory.findMany({
    where: { userId, ...(kind ? { kind } : {}) },
    orderBy: { viewedAt: 'desc' },
    take: Math.min(Math.max(take, 1), 100)
  });
}

export async function clearHistory(userId: string, kind?: HistoryKind) {
  const res = await prisma.viewHistory.deleteMany({ where: { userId, ...(kind ? { kind } : {}) } });
  return { deleted: res.count };
}

/** Group a list into day buckets for the timeline view (newest first). */
export function groupByDay<T extends { viewedAt: Date | string }>(items: T[], now = new Date()): { day: string; items: T[] }[] {
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const d = typeof item.viewedAt === 'string' ? new Date(item.viewedAt) : item.viewedAt;
    const key = dayKey(d, now);
    const list = buckets.get(key) || [];
    list.push(item);
    buckets.set(key, list);
  }
  return [...buckets.entries()].map(([day, list]) => ({ day, items: list }));
}

/** today | yesterday | YYYY-MM-DD, in the member's local sense of "today". */
export function dayKey(date: Date, now = new Date()): string {
  const startOf = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const diffDays = Math.round((startOf(now) - startOf(date)) / 86_400_000);
  if (diffDays === 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  return date.toISOString().slice(0, 10);
}
