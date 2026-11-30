import { ok, handleError } from '@/lib/http';
import { GAMES, GAME_CATEGORIES, gamesByCategory } from '@/lib/games/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return ok({
      categories: GAME_CATEGORIES.map((c) => ({
        ...c,
        games: gamesByCategory(c.key).map((g) => ({
          slug: g.slug,
          category: g.category,
          mode: g.mode,
          titleAr: g.titleAr,
          titleEn: g.titleEn,
          taglineAr: g.taglineAr,
          taglineEn: g.taglineEn,
          icon: g.icon,
          accent: g.accent,
          rtp: g.rtp,
          demo: g.demo
        }))
      })),
      total: GAMES.length
    });
  } catch (e) {
    return handleError(e);
  }
}
