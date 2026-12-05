import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * FORTRESS LEGENDS (directive section 9): achievements, badges and levels.
 *
 * The Achievement and UserAchievement models already exist and games award from
 * them; this is the missing management surface. No delete: removing an
 * achievement would cascade away every award a real user earned.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'games.read');

    const [achievements, totalAwards, holders, recent, games] = await Promise.all([
      prisma.achievement.findMany({
        orderBy: [{ gameId: 'asc' }, { threshold: 'asc' }],
        include: { game: { select: { id: true, titleAr: true } }, _count: { select: { userAchieved: true } } }
      }),
      prisma.userAchievement.count(),
      prisma.userAchievement.findMany({ distinct: ['userId'], select: { userId: true } }),
      prisma.userAchievement.findMany({
        orderBy: { unlockedAt: 'desc' },
        take: 20,
        include: {
          user: { select: { username: true } },
          achievement: { select: { titleAr: true, icon: true } }
        }
      }),
      prisma.game.findMany({ select: { id: true, titleAr: true }, orderBy: { titleAr: 'asc' }, take: 200 })
    ]);

    const perms = await permissionsFor(actor);
    return ok({
      canManage: hasPermission({ ...actor, permissions: perms }, 'games.manage'),
      achievements: achievements.map((a) => ({
        id: a.id,
        code: a.code,
        titleAr: a.titleAr,
        titleEn: a.titleEn,
        description: a.description,
        icon: a.icon,
        points: a.points,
        threshold: a.threshold,
        gameId: a.gameId,
        gameName: a.game?.titleAr ?? null,
        awarded: a._count.userAchieved
      })),
      totals: { achievements: achievements.length, awards: totalAwards, holders: holders.length, games: games.length },
      recent: recent.map((r) => ({
        id: r.id,
        username: r.user.username,
        title: r.achievement.titleAr,
        icon: r.achievement.icon,
        unlockedAt: r.unlockedAt.toISOString()
      })),
      games
    });
  } catch (e) {
    return handleError(e);
  }
}

const achievementSchema = z.object({
  id: z.string().min(1).optional(),
  code: z.string().min(2).max(40).regex(/^[a-z0-9_.-]+$/, 'الكود بحروف صغيرة وأرقام ونقطة وشُرطة بس'),
  titleAr: z.string().min(2).max(80),
  titleEn: z.string().min(2).max(80),
  description: z.string().min(2).max(240),
  icon: z.string().min(1).max(8),
  points: z.number().int().min(0).max(10_000),
  threshold: z.number().int().min(0).max(1_000_000),
  gameId: z.string().min(1).nullable().optional()
});

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'games.manage');
    const input = achievementSchema.parse(await readJson(req));
    const ip = clientIp(req);

    if (input.gameId) {
      const game = await prisma.game.findUnique({ where: { id: input.gameId }, select: { id: true } });
      if (!game) throw new ApiError(404, 'اللعبة غير موجودة', 'NOT_FOUND');
    }

    const data = {
      code: input.code,
      titleAr: input.titleAr,
      titleEn: input.titleEn,
      description: input.description,
      icon: input.icon,
      points: input.points,
      threshold: input.threshold,
      gameId: input.gameId ?? null
    };

    const saved = input.id
      ? await prisma.achievement.update({ where: { id: input.id }, data })
      : await prisma.achievement.create({ data });

    await audit({
      actorId: actor.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'achievement',
      targetId: saved.id,
      metadata: { code: saved.code, created: !input.id },
      ip
    });
    return ok({ saved: { id: saved.id, code: saved.code } });
  } catch (e) {
    return handleError(e);
  }
}
