import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The last settled crash rounds, for the history rail.
 *
 * Real rows only: every dot is a round that actually settled, with the point it
 * ended on. Nothing here is generated, and no player is named.
 */
export async function GET() {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-crash-history:${user.id}`, 60, 60);

    const rows = await prisma.casinoBet.findMany({
      where: { game: 'CRASH', status: 'SETTLED' },
      orderBy: { settledAt: 'desc' },
      take: 30,
      select: { id: true, outcome: true, state: true, settledAt: true }
    });

    const rounds = rows
      .map((row) => {
        const o = (row.outcome ?? {}) as Record<string, unknown>;
        const s = (row.state ?? {}) as Record<string, unknown>;
        const point = typeof o.crashPoint === 'number' ? o.crashPoint : typeof s.crashPoint === 'number' ? s.crashPoint : null;
        return point === null ? null : { id: row.id, point, at: row.settledAt?.toISOString() ?? null };
      })
      .filter((r): r is { id: string; point: number; at: string | null } => r !== null);

    return ok({ rounds });
  } catch (error) {
    return handleError(error);
  }
}
