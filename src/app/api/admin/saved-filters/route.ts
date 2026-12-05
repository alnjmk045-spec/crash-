import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Saved list views.
 *
 * A saved view is the filter state a page already understands, kept as JSON and
 * scoped to one admin and one page. The server never interprets `params` — the
 * page that saved it is the only thing that knows what the fields mean, so a
 * stale view can never change a query the page did not build itself.
 */
const createSchema = z.object({
  scope: z.enum(['users', 'tickets', 'audit', 'moderation', 'complaints']),
  name: z.string().min(1).max(40),
  params: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).default({})
});

const SCOPE_PERMISSION = {
  users: 'users.read',
  tickets: 'support.read',
  audit: 'audit.read',
  moderation: 'videos.read',
  complaints: 'reports.read'
} as const;

/** Only the caller's own views: a shared view would need its own permission story. */
export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    const scope = new URL(req.url).searchParams.get('scope');
    if (scope && !(scope in SCOPE_PERMISSION)) throw new ApiError(422, 'نطاق غير معروف', 'UNKNOWN_SCOPE');
    if (scope) await requirePermission(actor, SCOPE_PERMISSION[scope as keyof typeof SCOPE_PERMISSION]);

    const filters = await prisma.savedFilter.findMany({
      where: { userId: actor.id, ...(scope ? { scope } : {}) },
      orderBy: { createdAt: 'asc' }
    });
    return ok({ filters });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    const body = createSchema.parse(await readJson(req));
    await requirePermission(actor, SCOPE_PERMISSION[body.scope]);

    // Saving the same name twice replaces the stored view instead of failing:
    // an admin adjusting a view expects it to update, not to be told it exists.
    const filter = await prisma.savedFilter.upsert({
      where: { userId_scope_name: { userId: actor.id, scope: body.scope, name: body.name } },
      create: { userId: actor.id, scope: body.scope, name: body.name, params: body.params },
      update: { params: body.params }
    });
    return ok({ filter }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await requireStaff();
    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new ApiError(422, 'معرّف مطلوب', 'MISSING_ID');

    // deleteMany scopes by userId: deleting someone else's view is not an
    // error the caller can observe, it is simply not their row.
    const { count } = await prisma.savedFilter.deleteMany({ where: { id, userId: actor.id } });
    if (count === 0) throw new ApiError(404, 'العرض غير موجود', 'NOT_FOUND');
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}
