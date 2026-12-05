import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * API management (directive section 6, item 21).
 *
 * The API surface this platform actually depends on: the game providers wired
 * into the catalogue, their recent calls and failures, and the rate-limit
 * buckets that are live right now. Read-only on purpose — provider state is
 * changed from the providers page, where the sync is audited.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const now = new Date();
    const [providers, logs, limits, games, failing] = await Promise.all([
      prisma.provider.findMany({
        orderBy: { slug: 'asc' },
        include: { _count: { select: { games: true, logs: true } } }
      }),
      prisma.providerLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30, include: { provider: { select: { slug: true, name: true } } } }),
      prisma.rateLimit.findMany({ where: { expiresAt: { gt: now } }, orderBy: { count: 'desc' }, take: 20 }),
      prisma.providerGame.count(),
      prisma.providerLog.count({ where: { level: 'error', createdAt: { gte: new Date(now.getTime() - 24 * 3600_000) } } })
    ]);

    return ok({
      providers: providers.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        adapter: p.adapter,
        status: p.status,
        demoOnly: p.demoOnly,
        lastSyncAt: p.lastSyncAt ? p.lastSyncAt.toISOString() : null,
        games: p._count.games,
        calls: p._count.logs
      })),
      logs: logs.map((l) => ({
        id: l.id,
        provider: l.provider.name,
        level: l.level,
        action: l.action,
        message: l.message,
        createdAt: l.createdAt.toISOString()
      })),
      limits: limits.map((l) => ({ key: l.key, count: l.count, expiresAt: l.expiresAt.toISOString() })),
      totals: { providers: providers.length, games, activeLimits: limits.length, errors24h: failing }
    });
  } catch (e) {
    return handleError(e);
  }
}
