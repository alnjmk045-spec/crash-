import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  id: z.string().trim().min(1),
  status: z.enum(['NEW', 'CONTACTED', 'WON', 'LOST'])
});

/** White-label enquiries, newest first. */
export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.read');
    const items = await prisma.whiteLabelLead.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    return ok({ items });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.write');
    const body = patchSchema.parse(await readJson(req));
    const row = await prisma.whiteLabelLead.update({ where: { id: body.id }, data: { status: body.status } });
    return ok({ id: row.id, status: row.status });
  } catch (e) {
    return handleError(e);
  }
}
