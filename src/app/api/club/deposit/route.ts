import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { assertCanDeposit, clubMode } from '@/lib/club/compliance';
import { CLUB_MONEY } from '@/lib/club/money';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  amount: z.number().int().positive(),
  method: z.enum(['AGENT_CASH', 'BANK_TRANSFER', 'CRYPTO', 'CARD']).default('AGENT_CASH'),
  reference: z.string().max(120).optional(),
  proofUrl: z.string().url().max(500).optional()
});

export async function GET() {
  try {
    const account = await requireClubAccount();
    const [requests, wallet] = await Promise.all([
      prisma.clubDepositRequest.findMany({ where: { accountId: account.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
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
    await checkRateLimit(`club-deposit:${account.id}`, 10, 3600);
    const body = schema.parse(await readJson(req));
    if (body.amount < CLUB_MONEY.MIN_DEPOSIT || body.amount > CLUB_MONEY.MAX_DEPOSIT) {
      throw new ApiError(422, 'المبلغ خارج الحدود المسموحة / Amount outside allowed range', 'BAD_AMOUNT', {
        min: CLUB_MONEY.MIN_DEPOSIT,
        max: CLUB_MONEY.MAX_DEPOSIT
      });
    }

    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const approved = await prisma.clubDepositRequest.aggregate({
      where: { accountId: account.id, status: 'APPROVED', reviewedAt: { gte: since } },
      _sum: { amount: true }
    });
    const limit = account.dailyDepositLimit ?? CLUB_MONEY.MAX_DAILY_DEPOSIT;
    assertCanDeposit(account, body.amount, approved._sum.amount ?? 0, limit);

    const request = await prisma.clubDepositRequest.create({
      data: {
        accountId: account.id,
        amount: body.amount,
        method: body.method,
        reference: body.reference?.trim() || null,
        proofUrl: body.proofUrl || null,
        agentId: account.agentId
      }
    });
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: account.id,
      action: 'CLUB_DEPOSIT_REQUESTED',
      targetType: 'ClubDepositRequest',
      targetId: request.id,
      meta: { amount: body.amount, method: body.method, mode: clubMode() }
    });
    return ok({ request, mode: clubMode() }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
