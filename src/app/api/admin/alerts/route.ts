import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { hasPermission, permissionsFor } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { z } from 'zod';
import type { NotificationType } from '@prisma/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin alert inbox.
 *
 * Returns the caller's own admin notifications (the ones fanned out by
 * `alertAdmins`) plus live counters for every queue that needs a human, so the
 * owner can see at a glance whether anything is waiting.
 */
const ALERT_TYPES: NotificationType[] = ['SUPPORT', 'EARNINGS', 'CAMPAIGN', 'SYSTEM', 'VIDEO_STATUS'];

export async function GET() {
  try {
    const user = await requireStaff();
    // The pending-withdrawal queue is a financial figure. Without payouts.review
    // the key is absent from the response, not zero.
    const canPayouts = hasPermission({ ...user, permissions: await permissionsFor(user) }, 'payouts.review');

    const [alerts, unread, payouts, tickets, reports, verifications, campaigns, drafts] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id, type: { in: ALERT_TYPES } },
        orderBy: { createdAt: 'desc' },
        take: 80
      }),
      prisma.notification.count({
        where: { userId: user.id, read: false, type: { in: ALERT_TYPES } }
      }),
      canPayouts ? prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } } }) : Promise.resolve(null),
      prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      prisma.report.count({ where: { status: 'OPEN' } }),
      prisma.verificationRequest.count({ where: { status: 'PENDING' } }),
      prisma.campaign.count({ where: { status: 'PENDING_REVIEW' } }),
      // Posts waiting for review: the queue that grows every time someone uploads.
      prisma.video.count({ where: { status: 'DRAFT' } })
    ]);

    const queues = { ...(canPayouts ? { payouts } : {}), tickets, reports, verifications, campaigns, drafts };
    // Two different numbers, and they used to be confused for each other: the
    // unread count is an inbox, the queues are work. The badge on the sidebar
    // shows the work, because that is the thing that needs a person.
    const queueTotal = Object.values(queues).reduce((sum: number, n) => sum + (typeof n === 'number' ? n : 0), 0);
    return ok({ alerts, unread, queues, queueTotal });
  } catch (e) {
    return handleError(e);
  }
}

const markSchema = z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() });

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    const body = markSchema.parse(await readJson(req));
    await prisma.notification.updateMany({
      where: { userId: user.id, ...(body.all ? {} : { id: { in: body.ids ?? [] } }) },
      data: { read: true }
    });
    return ok({ marked: true });
  } catch (e) {
    return handleError(e);
  }
}
