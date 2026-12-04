import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'ads.read');
    const items = await prisma.adRequest.findMany({ orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 200 });
    return ok({ items, canMarkPaid: Boolean(user.isRoot || user.role === 'ROOT_ADMIN') });
  } catch (e) {
    return handleError(e);
  }
}
