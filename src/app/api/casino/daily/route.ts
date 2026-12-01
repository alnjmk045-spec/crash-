import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError } from '@/lib/http';
import { claimDailyBonus } from '@/lib/casino';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-daily:${user.id}`, 10, 3600);
    const result = await claimDailyBonus(user.id);
    const fresh = await prisma.user.findUnique({ where: { id: user.id }, select: { casinoBalance: true } });
    return ok({ ...result, balance: fresh?.casinoBalance ?? 0 });
  } catch (e) {
    return handleError(e);
  }
}
