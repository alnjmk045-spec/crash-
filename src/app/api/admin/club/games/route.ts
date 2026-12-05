import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';
import { CLUB_GAMES } from '@/lib/club/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  slug: z.string().min(1),
  enabled: z.boolean().optional(),
  demoEnabled: z.boolean().optional(),
  minBet: z.number().int().min(1).max(10_000_000).optional(),
  maxBet: z.number().int().min(1).max(10_000_000).optional(),
  maxPayout: z.number().int().min(1).max(100_000_000).optional(),
  sortOrder: z.number().int().min(0).max(999).optional()
});

export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'games.read');
    const settings = await prisma.clubGameSetting.findMany();
    const byslug = new Map(settings.map((s) => [s.slug, s]));
    return ok({
      games: CLUB_GAMES.map((g) => {
        const s = byslug.get(g.slug);
        return {
          slug: g.slug,
          game: g.game,
          category: g.category,
          titleEn: g.titleEn,
          titleAr: g.titleAr,
          rtp: g.rtp,
          enabled: s?.enabled ?? true,
          demoEnabled: s?.demoEnabled ?? true,
          minBet: s?.minBet ?? 100,
          maxBet: s?.maxBet ?? 100000,
          maxPayout: s?.maxPayout ?? 5000000,
          sortOrder: s?.sortOrder ?? 0
        };
      })
    });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Enabling/disabling a game is a kill switch. Disabling only blocks new rounds:
 * rounds already settled stay in the audit log untouched.
 */
export async function PATCH(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'games.manage');
    const body = patchSchema.parse(await readJson(req));
    const catalogGame = CLUB_GAMES.find((g) => g.slug === body.slug);
    if (!catalogGame) throw new ApiError(404, 'اللعبة غير موجودة / Game not found', 'NOT_FOUND');

    const minBet = body.minBet;
    const maxBet = body.maxBet;
    if (minBet !== undefined && maxBet !== undefined && minBet > maxBet) {
      throw new ApiError(422, 'الحد الأدنى أكبر من الأعلى / minBet greater than maxBet', 'BAD_LIMITS');
    }

    const setting = await prisma.clubGameSetting.upsert({
      where: { slug: body.slug },
      create: {
        slug: body.slug,
        game: catalogGame.game,
        enabled: body.enabled ?? true,
        demoEnabled: body.demoEnabled ?? true,
        minBet: body.minBet ?? 100,
        maxBet: body.maxBet ?? 100000,
        maxPayout: body.maxPayout ?? 5000000,
        rtpLabel: catalogGame.rtp,
        sortOrder: body.sortOrder ?? 0
      },
      update: {
        ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
        ...(body.demoEnabled !== undefined ? { demoEnabled: body.demoEnabled } : {}),
        ...(body.minBet !== undefined ? { minBet: body.minBet } : {}),
        ...(body.maxBet !== undefined ? { maxBet: body.maxBet } : {}),
        ...(body.maxPayout !== undefined ? { maxPayout: body.maxPayout } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {})
      }
    });

    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_GAME_SETTING_UPDATED',
      targetType: 'ClubGameSetting',
      targetId: setting.id,
      meta: { slug: body.slug, enabled: setting.enabled, demoEnabled: setting.demoEnabled }
    });
    return ok({ setting });
  } catch (e) {
    return handleError(e);
  }
}
