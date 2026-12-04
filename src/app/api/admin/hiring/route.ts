import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/lib/jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Hiring applications. Root and management_supervisor only (hiring.manage). Never shared with ticket queues. */
export async function GET(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'hiring.manage');
    const status = new URL(req.url).searchParams.get('status');
    const where = status && (APPLICATION_STATUSES as readonly string[]).includes(status) ? { status: status as ApplicationStatus } : {};
    const applications = await prisma.hiringApplication.findMany({ where, orderBy: { createdAt: 'desc' }, take: 300 });
    return ok({ applications });
  } catch (e) {
    return handleError(e);
  }
}
