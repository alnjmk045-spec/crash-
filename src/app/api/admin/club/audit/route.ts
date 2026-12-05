import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { handleError, ok } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The Club audit log is append-only: there is no write path here, only reads.
 * Staff cannot edit or delete rows, by design.
 */
export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'audit.read');
    const params = new URL(req.url).searchParams;
    const take = Math.min(Math.max(Number(params.get('take') || 100), 1), 300);
    const action = params.get('action');
    const rows = await prisma.clubAuditLog.findMany({
      where: action ? { action } : {},
      orderBy: { createdAt: 'desc' },
      take
    });
    return ok({ entries: rows });
  } catch (e) {
    return handleError(e);
  }
}
