import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Conversation list: one row per person, newest first, with unread counts. */
export async function GET() {
  try {
    const me = await requireUser();
    await checkRateLimit(`dm-list:${me.id}`, 120, 60);
    const recent = await prisma.directMessage.findMany({
      where: { OR: [{ senderId: me.id }, { recipientId: me.id }] },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, senderId: true, recipientId: true, body: true, createdAt: true, readAt: true }
    });
    // Our app has now fetched everything addressed to us: mark it delivered.
    await prisma.directMessage.updateMany({
      where: { recipientId: me.id, deliveredAt: null },
      data: { deliveredAt: new Date() }
    });
    const blocks = await prisma.userBlock.findMany({ where: { blockerId: me.id }, select: { blockedId: true } });
    const blockedSet = new Set(blocks.map((b) => b.blockedId));
    const byPeer = new Map<string, { peerId: string; last: (typeof recent)[number]; unread: number }>();
    for (const m of recent) {
      const peerId = m.senderId === me.id ? m.recipientId : m.senderId;
      const row = byPeer.get(peerId) ?? { peerId, last: m, unread: 0 };
      if (m.recipientId === me.id && !m.readAt && !blockedSet.has(peerId)) row.unread++;
      byPeer.set(peerId, row);
    }
    const peers = await prisma.user.findMany({
      where: { id: { in: [...byPeer.keys()] } },
      select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } }
    });
    const pMap = new Map(peers.map((p) => [p.id, p]));
    const items = [...byPeer.values()].map((r) => {
      const p = pMap.get(r.peerId);
      return {
        username: p?.username ?? '',
        displayName: p?.profile?.displayName ?? p?.username ?? '',
        avatarUrl: p?.profile?.avatarUrl ?? null,
        lastBody: r.last.body.slice(0, 80),
        lastAt: r.last.createdAt,
        lastMine: r.last.senderId === me.id,
        unread: r.unread,
        blocked: blockedSet.has(r.peerId)
      };
    });
    const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { dmEnabled: true } });
    return ok({ items, dmEnabled: profile?.dmEnabled ?? true, totalUnread: items.reduce((n, i) => n + i.unread, 0) });
  } catch (e) {
    return handleError(e);
  }
}

const settingsSchema = z.object({ dmEnabled: z.boolean() });

/** Turn incoming chat on or off for my own account. */
export async function PATCH(req: Request) {
  try {
    const me = await requireUser();
    await checkRateLimit(`dm-settings:${me.id}`, 20, 3600);
    const { dmEnabled } = settingsSchema.parse(await readJson(req));
    await prisma.profile.update({ where: { userId: me.id }, data: { dmEnabled } });
    return ok({ dmEnabled });
  } catch (e) {
    return handleError(e);
  }
}
