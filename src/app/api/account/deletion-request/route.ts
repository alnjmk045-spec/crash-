import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { DELETION_COOL_OFF_DAYS, canCancelDeletion, daysUntil, deletionExecuteAfter } from '@/lib/account-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ reason: z.string().max(500).optional() });

const SELECT = {
  id: true,
  status: true,
  reason: true,
  requestedAt: true,
  executeAfter: true,
  canceledAt: true,
  completedAt: true
} as const;

function shape(r: {
  id: string;
  status: 'PENDING' | 'CANCELED' | 'COMPLETED';
  reason: string | null;
  requestedAt: Date;
  executeAfter: Date;
  canceledAt: Date | null;
  completedAt: Date | null;
}) {
  return {
    request: {
      id: r.id,
      status: r.status,
      reason: r.reason,
      requestedAt: r.requestedAt.toISOString(),
      executeAfter: r.executeAfter.toISOString(),
      canceledAt: r.canceledAt ? r.canceledAt.toISOString() : null,
      completedAt: r.completedAt ? r.completedAt.toISOString() : null,
      daysLeft: daysUntil(r.executeAfter),
      canCancel: canCancelDeletion(r.status)
    },
    coolOffDays: DELETION_COOL_OFF_DAYS
  };
}

export async function GET() {
  try {
    const me = await requireUser();
    const row = await prisma.accountDeletionRequest.findUnique({ where: { userId: me.id }, select: SELECT });
    return ok(row ? shape(row) : { request: null, coolOffDays: DELETION_COOL_OFF_DAYS });
  } catch (e) {
    return handleError(e);
  }
}

/** Ask to close the account. Nothing happens for 14 days, and cancelling is real. */
export async function POST(req: Request) {
  try {
    const me = await requireUser();
    await checkRateLimit(`account-deletion:${me.id}`, 10, 3600);
    const body = schema.parse(await readJson(req).catch(() => ({})));
    const existing = await prisma.accountDeletionRequest.findUnique({
      where: { userId: me.id },
      select: { status: true }
    });
    if (existing?.status === 'PENDING') return fail(409, 'فيه طلب حذف مفتوح بالفعل', 'ALREADY_PENDING');
    if (existing?.status === 'COMPLETED') return fail(409, 'الحساب مقفول بالفعل', 'ALREADY_COMPLETED');
    const row = await prisma.accountDeletionRequest.upsert({
      where: { userId: me.id },
      update: {
        status: 'PENDING',
        reason: body.reason ?? null,
        requestedAt: new Date(),
        executeAfter: deletionExecuteAfter(),
        canceledAt: null
      },
      create: { userId: me.id, reason: body.reason ?? null, executeAfter: deletionExecuteAfter() },
      select: SELECT
    });
    await audit({
      actorId: me.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'deletion-request',
      metadata: { status: 'PENDING' },
      ip: clientIp(req)
    });
    return ok(shape(row));
  } catch (e) {
    return handleError(e);
  }
}

/** Cancel a pending request. Only PENDING can be cancelled, and it stays cancelled. */
export async function DELETE(req: Request) {
  try {
    const me = await requireUser();
    await checkRateLimit(`account-deletion-cancel:${me.id}`, 10, 3600);
    const row = await prisma.accountDeletionRequest.findUnique({ where: { userId: me.id }, select: SELECT });
    if (!row) return fail(404, 'مفيش طلب حذف', 'NO_REQUEST');
    if (!canCancelDeletion(row.status)) return fail(409, 'الطلب مش قابل للإلغاء', 'NOT_CANCELABLE');
    const updated = await prisma.accountDeletionRequest.update({
      where: { userId: me.id },
      data: { status: 'CANCELED', canceledAt: new Date() },
      select: SELECT
    });
    await audit({
      actorId: me.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'deletion-request',
      metadata: { status: 'CANCELED' },
      ip: clientIp(req)
    });
    return ok(shape(updated));
  } catch (e) {
    return handleError(e);
  }
}
