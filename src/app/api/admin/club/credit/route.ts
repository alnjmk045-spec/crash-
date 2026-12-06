import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { creditClubWallet, ensureClubWallet } from '@/lib/club/wallet';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Staff credit Club chips to one account.
 *
 * This is a ledger write and nothing else: one transaction that increments the
 * balance through creditClubWallet and appends the audit row that says who did
 * it, how much, and why. It never touches the player-facing deposit path, the
 * withdrawal path or the platform wallet, so a staff credit cannot be mistaken
 * for money coming in or going out.
 *
 * The cap is a guard against a fat finger, not a business rule: 10,000.00 in
 * one credit, and the amount must be a whole number of piasters.
 */
const MAX_SINGLE_CREDIT = 1_000_000;

const schema = z.object({
  accountId: z.string().min(1),
  /** Minor units (piasters). */
  amount: z.number().int().positive().max(MAX_SINGLE_CREDIT),
  reason: z.string().trim().min(3).max(200),
  /** Client-supplied; a retry with the same key credits once. */
  requestId: z.string().min(8).max(64)
});

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const body = schema.parse(await readJson(req));

    const account = await prisma.clubAccount.findUnique({
      where: { id: body.accountId },
      select: { id: true, username: true, status: true }
    });
    if (!account) throw new ApiError(404, 'حساب النادي غير موجود / Club account not found', 'ACCOUNT_NOT_FOUND');
    if (account.status === 'CLOSED') {
      throw new ApiError(422, 'الحساب مغلق / Account is closed', 'ACCOUNT_CLOSED');
    }

    await ensureClubWallet(account.id);

    const idempotencyKey = `admin-credit:${body.requestId}`;
    const existing = await prisma.clubTransaction.findUnique({ where: { idempotencyKey } });
    if (existing) {
      // A retry of the same request: report the credit that already happened
      // instead of writing a second one.
      return ok({
        replay: true,
        transaction: {
          id: existing.id,
          amount: existing.amount,
          balanceAfter: existing.balanceAfter,
          note: existing.note,
          createdAt: existing.createdAt
        }
      });
    }

    const out = await prisma.$transaction(async (tx) => {
      const entry = await creditClubWallet(tx, account.id, body.amount, {
        type: 'ADJUSTMENT',
        refType: 'admin_credit',
        refId: actor.id,
        idempotencyKey,
        note: body.reason
      });
      await clubAudit(tx, {
        actorType: 'ADMIN',
        actorId: actor.id,
        action: 'CLUB_CHIPS_CREDITED',
        targetType: 'ClubAccount',
        targetId: account.id,
        meta: {
          amount: body.amount,
          reason: body.reason,
          transactionId: entry.id,
          balanceAfter: entry.balanceAfter,
          username: account.username
        }
      });
      return entry;
    });

    return ok({
      replay: false,
      transaction: {
        id: out.id,
        amount: out.amount,
        balanceAfter: out.balanceAfter,
        note: out.note,
        createdAt: out.createdAt
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
