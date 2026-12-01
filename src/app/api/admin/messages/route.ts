import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, ApiError } from '@/lib/http';
import { permissionsFor } from '@/lib/rbac';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Moderation view. Staff only (2FA enforced by requireStaff). Private chats are never
 * browsable: only conversations that a user reported are readable, and only the last 40 messages.
 */
export async function GET() {
  try {
    const user = await requireStaff();
    const perms = await permissionsFor(user);
    if (!user.isRoot && !perms.includes('reports.read')) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
    const reports = await prisma.report.findMany({
      where: { targetType: 'USER', reason: { startsWith: 'DM:' } },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { reporter: { select: { id: true, username: true } } }
    });
    const targets = await prisma.user.findMany({
      where: { id: { in: reports.map((r) => r.targetId) } },
      select: { id: true, username: true }
    });
    const tMap = new Map(targets.map((t) => [t.id, t.username]));
    const items = await Promise.all(
      reports.map(async (r) => {
        const rows = await prisma.directMessage.findMany({
          where: { OR: [{ senderId: r.reporter.id, recipientId: r.targetId }, { senderId: r.targetId, recipientId: r.reporter.id }] },
          orderBy: { createdAt: 'desc' },
          take: 40,
          select: { id: true, senderId: true, body: true, createdAt: true }
        });
        return {
          id: r.id,
          status: r.status,
          reason: r.reason.replace(/^DM:/, ''),
          details: r.details,
          createdAt: r.createdAt,
          reporter: r.reporter.username,
          target: tMap.get(r.targetId) ?? '?',
          messages: rows.reverse().map((m) => ({ id: m.id, from: m.senderId === r.reporter.id ? r.reporter.username : tMap.get(r.targetId) ?? '?', body: m.body, createdAt: m.createdAt }))
        };
      })
    );
    return ok({ items });
  } catch (e) {
    return handleError(e);
  }
}
