import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError, clientIp } from '@/lib/http';
import { requirePermission, isRootActor } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Internal admin notes.
 *
 * Free text attached to a target (user, payout, ticket, video, report). Notes are
 * staff-only, are never shown to the member, and are never read by any automated
 * decision — they exist so the next admin inherits the context instead of
 * re-deriving it.
 */
const TARGETS = ['user', 'payout', 'ticket', 'video', 'report'] as const;

const createSchema = z.object({
  targetType: z.enum(TARGETS),
  targetId: z.string().min(1).max(64),
  body: z.string().min(2).max(2000),
  pinned: z.boolean().default(false)
});

export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const url = new URL(req.url);
    const targetType = url.searchParams.get('targetType');
    const targetId = url.searchParams.get('targetId');
    const q = url.searchParams.get('q');

    if (targetType && !(TARGETS as readonly string[]).includes(targetType)) {
      throw new ApiError(422, 'نوع هدف غير معروف', 'UNKNOWN_TARGET');
    }

    const notes = await prisma.adminNote.findMany({
      where: {
        ...(targetType ? { targetType } : {}),
        ...(targetId ? { targetId } : {}),
        ...(q ? { body: { contains: q, mode: 'insensitive' as const } } : {})
      },
      orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      include: { author: { select: { username: true } } }
    });

    return ok({ notes });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const body = createSchema.parse(await readJson(req));

    const note = await prisma.adminNote.create({
      data: { ...body, authorId: actor.id }
    });

    await audit({
      actorId: actor.id,
      action: 'ADMIN_NOTE_CREATE',
      targetType: body.targetType,
      targetId: body.targetId,
      metadata: { noteId: note.id, pinned: note.pinned },
      ip: clientIp(req)
    });

    return ok({ note }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new ApiError(422, 'معرّف مطلوب', 'MISSING_ID');

    const note = await prisma.adminNote.findUnique({ where: { id } });
    if (!note) throw new ApiError(404, 'الملاحظة غير موجودة', 'NOT_FOUND');
    // Your own note, or root. A note someone else wrote is their record.
    if (note.authorId !== actor.id && !isRootActor(actor)) {
      throw new ApiError(403, 'لا يمكنك حذف ملاحظة كتبها غيرك', 'NOT_AUTHOR');
    }

    await prisma.adminNote.delete({ where: { id } });
    await audit({
      actorId: actor.id,
      action: 'ADMIN_NOTE_DELETE',
      targetType: note.targetType,
      targetId: note.targetId,
      metadata: { noteId: note.id },
      ip: clientIp(req)
    });

    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}
