import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/db';
import { SITE_URL } from '@/lib/site';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';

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
    const creators = await prisma.user.findMany({
      where: { status: 'ACTIVE', username: { not: '' } },
      select: { username: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 500
    });
    dynamicPages = creators.map((u) => ({
      url: `${SITE_URL}/u/${u.username}`,
      lastModified: u.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.6
    }));
  } catch {
    // Database unavailable at build time — ship the static part only.
  }

  return [...staticPages, ...dynamicPages];
}
