import { ok, handleError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { partnerForUser } from '@/lib/partners';
import { partnerDailyStats } from '@/lib/partner/stats';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_DAYS = [7, 30, 90];

/** A partner's daily numbers. Read-only, scoped to the caller's own row. */
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner) return ok({ partner: null, days: 0, series: [], totals: null });

    const requested = Number(new URL(req.url).searchParams.get('days') ?? 30);
    const days = ALLOWED_DAYS.includes(requested) ? requested : 30;

    const stats = await partnerDailyStats(partner.id, days);
    return ok({ partner: { id: partner.id, code: partner.code, status: partner.status }, ...stats });
  } catch (e) {
    return handleError(e);
  }
}
