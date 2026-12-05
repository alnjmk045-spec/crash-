import { z } from 'zod';
import { prisma } from '@/lib/db';
import { handleError, ok, readJson } from '@/lib/http';
import { requireClubAccount } from '@/lib/club/auth';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  dailyDepositLimit: z.number().int().min(0).max(100_000_000).nullable().optional(),
  dailyLossLimit: z.number().int().min(0).max(100_000_000).nullable().optional(),
  sessionLimitMin: z.number().int().min(0).max(1440).nullable().optional(),
  selfExcludeDays: z.number().int().min(1).max(365).optional(),
  submitKyc: z.boolean().optional()
});

export async function GET() {
  try {
    const account = await requireClubAccount();
    return ok({
      account: {
        id: account.id,
        username: account.username,
        email: account.email,
        country: account.country,
        kycStatus: account.kycStatus,
        ageVerified: account.ageVerified,
        selfExcludedUntil: account.selfExcludedUntil,
        dailyDepositLimit: account.dailyDepositLimit,
        dailyLossLimit: account.dailyLossLimit,
        sessionLimitMin: account.sessionLimitMin
      }
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const account = await requireClubAccount();
    const body = schema.parse(await readJson(req));
    const data: Record<string, unknown> = {};
    if (body.dailyDepositLimit !== undefined) data.dailyDepositLimit = body.dailyDepositLimit;
    if (body.dailyLossLimit !== undefined) data.dailyLossLimit = body.dailyLossLimit;
    if (body.sessionLimitMin !== undefined) data.sessionLimitMin = body.sessionLimitMin;
    if (body.selfExcludeDays) data.selfExcludedUntil = new Date(Date.now() + body.selfExcludeDays * 24 * 3600 * 1000);
    if (body.submitKyc && account.kycStatus === 'NONE') data.kycStatus = 'PENDING';

    const updated = await prisma.clubAccount.update({ where: { id: account.id }, data });
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: account.id,
      action: 'CLUB_ACCOUNT_UPDATED',
      targetType: 'ClubAccount',
      targetId: account.id,
      meta: { fields: Object.keys(data), selfExcludeDays: body.selfExcludeDays ?? null, submitKyc: Boolean(body.submitKyc) }
    });
    return ok({
      account: {
        id: updated.id,
        kycStatus: updated.kycStatus,
        selfExcludedUntil: updated.selfExcludedUntil,
        dailyDepositLimit: updated.dailyDepositLimit,
        dailyLossLimit: updated.dailyLossLimit,
        sessionLimitMin: updated.sessionLimitMin
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
