import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { favouriteSlugs } from '@/lib/games/data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const body = z.object({ slug: z.string().min(1).max(80) });
const MAX_FAVOURITES = 200;

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ slugs: await favouriteSlugs(user.id) });
  } catch (e) {
    return handleError(e);
  }
}

async function activeGame(slug: string) {
  const game = await prisma.game.findUnique({ where: { slug }, select: { slug: true, active: true } });
  if (!game || !game.active) throw new ApiError(404, 'اللعبة غير موجودة', 'NOT_FOUND');
}

/** Add a favourite. Idempotent: adding twice leaves one row. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`game-fav:${user.id}`, 120, 3600);
    const { slug } = body.parse(await readJson(req));
    await activeGame(slug);
    const count = await prisma.gameFavorite.count({ where: { userId: user.id } });
    if (count >= MAX_FAVOURITES) throw new ApiError(409, 'وصلت للحد الأقصى للمفضلة', 'FAVOURITES_FULL');
    await prisma.gameFavorite.upsert({
      where: { userId_gameSlug: { userId: user.id, gameSlug: slug } },
      create: { userId: user.id, gameSlug: slug },
      update: {}
    });
    return ok({ slug, favourite: true });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`game-fav:${user.id}`, 120, 3600);
    const { slug } = body.parse(await readJson(req));
    await prisma.gameFavorite.deleteMany({ where: { userId: user.id, gameSlug: slug } });
    return ok({ slug, favourite: false });
  } catch (e) {
    return handleError(e);
  }
}
