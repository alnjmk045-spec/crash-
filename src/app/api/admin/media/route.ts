import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { storageConfigured } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * FORTRESS CLOUD + MEDIA (directive section 9, items 6 and 21).
 *
 * One page for the two: an inventory of every asset the platform stores, the
 * storage provider's state, and the assets that are actually broken (published
 * with no playback URL, or no thumbnail). Two pages over the same tables would
 * be two sources of truth for the same files.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const [videoTotals, byProvider, byStatus, creatives, creativeThumbs, broken, noThumb, recent, adsWithMedia] = await Promise.all([
      prisma.video.aggregate({ where: { status: { not: 'DELETED' } }, _count: { _all: true }, _sum: { sizeBytes: true, durationSec: true } }),
      prisma.video.groupBy({ by: ['provider'], where: { status: { not: 'DELETED' } }, _count: { _all: true }, _sum: { sizeBytes: true } }),
      prisma.video.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.adCreative.count(),
      prisma.adCreative.count({ where: { thumbnailUrl: { not: null } } }),
      prisma.video.count({ where: { status: 'PUBLISHED', playbackUrl: null } }),
      prisma.video.count({ where: { status: { not: 'DELETED' }, thumbnailUrl: null } }),
      prisma.video.findMany({
        where: { status: { not: 'DELETED' } },
        orderBy: { createdAt: 'desc' },
        take: 15,
        select: {
          id: true,
          title: true,
          mediaKind: true,
          provider: true,
          sizeBytes: true,
          durationSec: true,
          playbackUrl: true,
          thumbnailUrl: true,
          createdAt: true,
          author: { select: { username: true } }
        }
      }),
      prisma.campaign.count({ where: { creatives: { some: {} } } })
    ]);

    return ok({
      storage: { configured: storageConfigured() },
      totals: {
        videos: videoTotals._count._all,
        bytes: videoTotals._sum.sizeBytes ?? 0,
        seconds: videoTotals._sum.durationSec ?? 0,
        creatives,
        creativeThumbs,
        campaignsWithMedia: adsWithMedia,
        brokenPlayback: broken,
        missingThumbnails: noThumb
      },
      byProvider: byProvider.map((p) => ({ provider: p.provider, videos: p._count._all, bytes: p._sum.sizeBytes ?? 0 })),
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count._all })),
      recent: recent.map((v) => ({
        id: v.id,
        title: v.title,
        mediaKind: v.mediaKind,
        provider: v.provider,
        username: v.author.username,
        sizeBytes: v.sizeBytes,
        durationSec: v.durationSec,
        hasPlayback: Boolean(v.playbackUrl),
        hasThumb: Boolean(v.thumbnailUrl),
        createdAt: v.createdAt.toISOString()
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
