import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';
import { listTournaments, tournamentStats } from '@/lib/club/tournaments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  slug: z.string().min(3),
  action: z.enum(['CANCEL', 'CLEAR_FLAG']),
  accountId: z.string().optional()
});

export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'games.read');
    const [tournaments, stats, flagged] = await Promise.all([
      listTournaments(),
      tournamentStats(),
      prisma.clubTournamentEntry.findMany({
        where: { flagged: true },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        include: {
          tournament: { select: { slug: true, titleEn: true } },
          account: { select: { username: true } }
        }
      })
    ]);
    return ok({ tournaments, stats, flagged });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'games.manage');
    const body = schema.parse(await readJson(req));

    const t = await prisma.clubTournament.findUnique({ where: { slug: body.slug } });
    if (!t) return ok({ error: 'NOT_FOUND' }, { status: 404 });

    if (body.action === 'CANCEL') {
      const updated = await prisma.clubTournament.update({ where: { id: t.id }, data: { status: 'CANCELLED' } });
      await clubAudit(prisma, {
        actorType: 'ADMIN',
        actorId: actor.id,
        action: 'CLUB_TOURNAMENT_CANCELLED',
        targetType: 'ClubTournament',
        targetId: t.id,
        meta: { slug: t.slug }
      });
      return ok({ tournament: updated });
    }

    if (!body.accountId) return ok({ error: 'ACCOUNT_REQUIRED' }, { status: 422 });
    const updated = await prisma.clubTournamentEntry.update({
      where: { tournamentId_accountId: { tournamentId: t.id, accountId: body.accountId } },
      data: { flagged: false, flagReason: null }
    });
    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_TOURNAMENT_FLAG_CLEARED',
      targetType: 'ClubTournamentEntry',
      targetId: updated.id,
      meta: { slug: t.slug, accountId: body.accountId }
    });
    return ok({ entry: updated });
  } catch (e) {
    return handleError(e);
  }
}
