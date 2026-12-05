import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { auditCategory, auditLabel } from '@/lib/account-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * My own recent actions. Reads the same append-only AuditLog the platform writes
 * for sensitive operations, filtered to me as the actor, so the page shows real
 * history or an honest empty state — never invented rows.
 */
export async function GET(req: Request) {
  try {
    const me = await requireUser();
    await checkRateLimit(`account-activity:${me.id}`, 60, 3600);
    const url = new URL(req.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50), 1), 100);
    const rows = await prisma.auditLog.findMany({
      where: { actorId: me.id },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, action: true, targetType: true, targetId: true, createdAt: true }
    });
    return ok({
      events: rows.map((r) => ({
        id: r.id,
        action: r.action,
        category: auditCategory(r.action),
        labelAr: auditLabel(r.action, 'ar'),
        labelEn: auditLabel(r.action, 'en'),
        targetType: r.targetType,
        targetId: r.targetId,
        createdAt: r.createdAt.toISOString()
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}
