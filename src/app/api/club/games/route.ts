import { prisma } from '@/lib/db';
import { handleError, ok } from '@/lib/http';
import { getClubAccount } from '@/lib/club/auth';
import { clubMode } from '@/lib/club/compliance';
import { CLUB_CATEGORIES, CLUB_GAMES } from '@/lib/club/catalog';
import { ensureClubWallet } from '@/lib/club/wallet';
import { clubPublicRound, clubRecentRounds } from '@/lib/club/play';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await prisma.clubGameSetting.findMany();
    const bySlug = new Map(settings.map((s) => [s.slug, s]));
    const games = CLUB_GAMES.map((g) => {
      const s = bySlug.get(g.slug);
      return {
        ...g,
        enabled: s?.enabled ?? true,
        demoEnabled: s?.demoEnabled ?? true,
        minBet: s?.minBet ?? 50,
        maxBet: s?.maxBet ?? 100000,
        maxPayout: s?.maxPayout ?? 5000000
      };
    });
    const account = await getClubAccount();
    let wallet = null;
    let recent: unknown[] = [];
    if (account) {
      const w = await ensureClubWallet(account.id);
      wallet = { balance: w.balance, locked: w.locked, currency: w.currency };
      // A crash round in progress must not carry its crash point into the
      // browser, so the list is sanitised before it leaves the server.
      recent = (await clubRecentRounds(account.id, 12)).map(clubPublicRound);
    }
    return ok({ mode: clubMode(), categories: CLUB_CATEGORIES, games, wallet, recent });
  } catch (e) {
    return handleError(e);
  }
}
