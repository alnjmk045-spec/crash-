import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { cairoDayStart } from '@/lib/command/range';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Notification management (directive section 6, item 27).
 *
 * What the platform has actually sent and what is reachable right now: in-app
 * notifications by type, browser push subscriptions, Telegram delivery results
 * and today's nudges. Sending is done through the existing broadcast endpoint
 * (POST /api/admin/notifications), which owns the audience and push logic.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const dayStart = cairoDayStart(new Date());
    const since = new Date(dayStart.getTime() - 6 * 24 * 3600_000);

    const [byType, total, pushes, lastPush, telegram, nudges, recent] = await Promise.all([
      prisma.notification.groupBy({ by: ['type'], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      prisma.notification.count({ where: { createdAt: { gte: since } } }),
      prisma.pushSubscription.count(),
      prisma.pushSubscription.aggregate({ _max: { lastUsedAt: true } }),
      prisma.telegramSendLog.groupBy({ by: ['ok'], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      prisma.nudgeLog.count({ where: { createdAt: { gte: dayStart } } }),
      prisma.notification.findMany({ orderBy: { createdAt: 'desc' }, take: 20, include: { user: { select: { username: true } } } })
    ]);

    const telegramOk = telegram.find((t) => t.ok)?._count._all ?? 0;
    const telegramFail = telegram.find((t) => !t.ok)?._count._all ?? 0;

    const perms = await permissionsFor(actor);
    return ok({
      canSend: hasPermission({ ...actor, permissions: perms }, 'notifications.send'),
      byType: byType.map((t) => ({ type: t.type, count: t._count._all })).sort((a, b) => b.count - a.count),
      total,
      window: '7d',
      push: { subscriptions: pushes, lastUsedAt: lastPush._max.lastUsedAt ? lastPush._max.lastUsedAt.toISOString() : null },
      telegram: { ok: telegramOk, failed: telegramFail },
      nudgesToday: nudges,
      recent: recent.map((n) => ({
        id: n.id,
        username: n.user.username,
        type: n.type,
        title: n.title,
        body: n.body,
        read: n.read,
        createdAt: n.createdAt.toISOString()
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
