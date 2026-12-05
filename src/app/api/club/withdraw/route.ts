import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { assertCanWithdraw, clubMode } from '@/lib/club/compliance';
import { CLUB_MONEY } from '@/lib/club/money';
import { lockClubFunds } from '@/lib/club/wallet';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  amount: z.number().int().positive(),
  method: z.enum(['BANK_TRANSFER', 'AGENT_CASH', 'CRYPTO']).default('BANK_TRANSFER'),
  destination: z.string().min(4).max(200),
  requestId: z.string().min(8).max(64)
});

export async function GET() {
  try {
    const account = await requireClubAccount();
    const [requests, wallet] = await Promise.all([
      prisma.clubWithdrawalRequest.findMany({ where: { accountId: account.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.clubWallet.findUnique({ where: { accountId: account.id } })
    ]);
    return ok({
      mode: clubMode(),
      wallet: wallet ? { balance: wallet.balance, locked: wallet.locked, currency: wallet.currency } : null,
      requests
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    await checkRateLimit(`club-withdraw:${account.id}`, 6, 3600);
    const body = schema.parse(await readJson(req));
    if (body.amount < CLUB_MONEY.MIN_WITHDRAWAL || body.amount > CLUB_MONEY.MAX_WITHDRAWAL) {
      throw new ApiError(422, 'المبلغ خارج حدود السحب / Amount outside withdrawal range', 'BAD_AMOUNT', {
        min: CLUB_MONEY.MIN_WITHDRAWAL,
        max: CLUB_MONEY.MAX_WITHDRAWAL
      });
    }
    assertCanWithdraw(account);

    const existing = await prisma.clubWithdrawalRequest.findUnique({ where: { idempotencyKey: body.requestId } });
    if (existing) return ok({ request: existing, replay: true });

    const result = await prisma.$transaction(async (tx) => {
      const ledger = await lockClubFunds(tx, account.id, body.amount, {
        type: 'WITHDRAWAL',
        refType: 'club_withdrawal',
        refId: body.requestId,
        idempotencyKey: `withdraw:${body.requestId}`,
        note: 'Withdrawal hold'
      });
      const request = await tx.clubWithdrawalRequest.create({
        data: {
          accountId: account.id,
          amount: body.amount,
          method: body.method,
          destination: body.destination.trim(),
          idempotencyKey: body.requestId,
          txId: ledger.id
        }
      });
      return { request, ledger };
    });

    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: account.id,
      action: 'CLUB_WITHDRAWAL_REQUESTED',
      targetType: 'ClubWithdrawalRequest',
      targetId: result.request.id,
      meta: { amount: body.amount, method: body.method }
    });
    return ok({ request: result.request, replay: false }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
