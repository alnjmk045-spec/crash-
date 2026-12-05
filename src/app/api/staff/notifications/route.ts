import { ok, handleError, readJson } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { markRead, recentNotices, unreadCount } from '@/lib/staff/notify';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET  — my staff notices and the unread count.
 * POST { ids?: string[] } — mark those read, or everything unread when omitted.
 *
 * A notice that points at a chat channel is only shown when the channel is
 * still readable, so a notice cannot outlive the access that produced it.
 */
export async function GET() {
  try {
    const ctx = await staffApiContext();
    const [items, unread] = await Promise.all([recentNotices(ctx.userId), unreadCount(ctx.userId)]);

    const channelIds = [...new Set(items.map((i) => i.channelId).filter((v): v is string => Boolean(v)))];
    const readable = new Set<string>();
    if (channelIds.length) {
      const channels = await prisma.staffChannel.findMany({
        where: { id: { in: channelIds }, active: true },
        select: { id: true, kind: true, department: true }
      });
      const { channelAccess } = await import('@/lib/staff/chat');
      // Direct channels are decided by membership, not by department, so the
      // membership rows are read first. Without this every DM notice looked
      // unreadable and arrived with its body and link stripped.
      const memberships = await prisma.staffChannelMember.findMany({
        where: { userId: ctx.userId, channelId: { in: channelIds } },
        select: { channelId: true }
      });
      const memberOf = new Set(memberships.map((m) => m.channelId));
      for (const c of channels) {
        const decision = channelAccess({ ...c, key: '', titleAr: '', titleEn: '', active: true }, ctx.actor, memberOf.has(c.id));
        if (decision.allowed) readable.add(c.id);
      }
    }

    return ok({
      items: items.map((i) => (i.channelId && !readable.has(i.channelId) ? { ...i, body: null, href: null } : i)),
      unread
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    const body = (await readJson(req).catch(() => ({}))) as { ids?: string[] };
    const result = await markRead(ctx.userId, Array.isArray(body.ids) ? body.ids : []);
    return ok({ updated: result.count, unread: await unreadCount(ctx.userId) });
  } catch (e) {
    return handleError(e);
  }
}
