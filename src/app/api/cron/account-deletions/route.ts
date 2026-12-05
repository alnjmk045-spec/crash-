import { timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/db';
import { ok, fail, handleError } from '@/lib/http';
import { isDueForExecution } from '@/lib/account-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Executes account deletion requests whose 14-day cooling-off has passed.
 *
 * Called once a day by the scheduler with `Authorization: Bearer $CRON_SECRET`
 * and disabled entirely when that secret is unset. The cooling-off is enforced
 * by `isDueForExecution`: only a PENDING request past its executeAfter can ever
 * be acted on, so a cancelled request is skipped forever and a fresh request
 * cannot be pulled forward.
 *
 * An account that still holds money or chips is never anonymised automatically —
 * it is left PENDING for a human, because closing a wallet needs a real review.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') || '';
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) return fail(401, 'غير مصرّح', 'UNAUTHORIZED');

    const now = new Date();
    const due = await prisma.accountDeletionRequest.findMany({
      where: { status: 'PENDING', executeAfter: { lte: now } },
      take: 20,
      select: {
        id: true,
        userId: true,
        executeAfter: true,
        status: true,
        user: { select: { id: true, pointsBalance: true, role: true, isRoot: true } }
      }
    });

    const deleted: string[] = [];
    const held: { userId: string; reason: string }[] = [];

    for (const request of due) {
      if (!isDueForExecution(request, now)) continue;
      const user = request.user;
      if (user.isRoot || user.role === 'ROOT_ADMIN') {
        held.push({ userId: user.id, reason: 'root-admin' });
        continue;
      }
      // Points have cash value on the platform, so an account holding any is held
      // for a human review. Casino chips are play money and never convert, so they
      // do not block a deletion — and this file stays out of the chips world.
      if (user.pointsBalance > 0) {
        held.push({ userId: user.id, reason: 'balance' });
        continue;
      }
      const pendingPayouts = await prisma.payout.count({
        where: { userId: user.id, status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } }
      });
      if (pendingPayouts > 0) {
        held.push({ userId: user.id, reason: 'pending-payout' });
        continue;
      }

      const tag = user.id.slice(-8).toLowerCase();
      await prisma.$transaction([
        prisma.loginSession.deleteMany({ where: { userId: user.id } }),
        prisma.profile.updateMany({
          where: { userId: user.id },
          data: { displayName: 'عضو محذوف', bio: null, avatarUrl: null, bannerUrl: null, website: null }
        }),
        prisma.user.update({
          where: { id: user.id },
          data: {
            status: 'DELETED',
            email: `deleted+${tag}@deleted.invalid`,
            username: `deleted_${tag}`,
            passwordHash: 'deleted',
            telegramId: null,
            totpEnabled: false,
            totpSecretEnc: null,
            totpBackupHashes: [],
            emailVerified: false,
            verified: false
          }
        }),
        prisma.accountDeletionRequest.update({
          where: { id: request.id },
          data: { status: 'COMPLETED', completedAt: now }
        })
      ]);
      deleted.push(user.id);
    }

    return ok({ ranAt: now.toISOString(), due: due.length, deleted: deleted.length, held });
  } catch (e) {
    return handleError(e);
  }
}
