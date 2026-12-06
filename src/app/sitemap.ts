import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/db';
import { SITE_URL } from '@/lib/site';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { PUBLIC_AUTHOR } from '@/lib/videos';
import { NOT_DEMO_ACCOUNT } from '@/lib/seed-accounts';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/shorts`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${SITE_URL}/games`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    // Leaderboards are disabled per the owner's decision (see lib/feature-flags).
    ...(LEADERBOARD_ENABLED
      ? [{ url: `${SITE_URL}/leaderboard`, lastModified: now, changeFrequency: 'hourly' as const, priority: 0.7 }]
      : []),
    { url: `${SITE_URL}/premium`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/disclaimer`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 }
  ];

  let dynamicPages: MetadataRoute.Sitemap = [];
  try {
    const [creators, posts] = await Promise.all([
      prisma.user.findMany({
        // A seed or test account's profile is not a page for search engines.
        where: { status: 'ACTIVE', username: { not: '' }, ...PUBLIC_AUTHOR, ...NOT_DEMO_ACCOUNT },
        select: { username: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 500
      }),
      // Every published public post is a page someone can share and search
      // engines can index, so it belongs here with its own date.
      prisma.video.findMany({
        where: { status: 'PUBLISHED', visibility: 'PUBLIC', author: PUBLIC_AUTHOR },
        select: { id: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 500
      })
    ]);
    dynamicPages = [
      ...creators.map((u) => ({
        url: `${SITE_URL}/u/${u.username}`,
        lastModified: u.updatedAt,
        changeFrequency: 'weekly' as const,
        priority: 0.6
      })),
      ...posts.map((p) => ({
        url: `${SITE_URL}/v/${p.id}`,
        lastModified: p.updatedAt,
        changeFrequency: 'weekly' as const,
        priority: 0.7
      }))
    ];
  } catch {
    // Database unavailable at build time — ship the static part only.
  }

  return [...staticPages, ...dynamicPages];
}
