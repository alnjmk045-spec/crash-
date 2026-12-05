import { z } from 'zod';
import { handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClubAccount } from '@/lib/club/auth';
import { joinTournament, listTournaments, tournamentStandings } from '@/lib/club/tournaments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ slug: z.string().min(3).max(80) });

export async function GET(req: Request) {
  try {
    const account = await getClubAccount();
    const slug = new URL(req.url).searchParams.get('slug');
    if (slug) {
      const board = await tournamentStandings(slug);
      return ok(board);
    }
    const tournaments = await listTournaments(account?.id);
    return ok({ tournaments, signedIn: Boolean(account) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const account = await getClubAccount();
    if (!account) return ok({ error: 'SIGN_IN_REQUIRED' }, { status: 401 });
    await checkRateLimit(`club-tournament-join:${account.id}`, 20, 3600);
    const body = schema.parse(await readJson(req));
    const entry = await joinTournament(account.id, body.slug);
    return ok({ entry }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
