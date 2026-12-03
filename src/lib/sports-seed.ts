import { prisma } from './db';
import { settleEvent } from './sports';

/**
 * Demo-sportsbook catalog maintenance.
 *
 * The sportsbook is demo-credits only and has no paid fixtures feed, so this
 * module keeps the section alive on its own:
 *   1. promote started matches to LIVE
 *   2. auto-settle matches that ended (started > 3h ago) with a plausible
 *      score weighted by the stored odds, so open predictions never hang
 *   3. top up upcoming fixtures from a curated team list so the section is
 *      never empty
 *
 * Runs lazily from the public GET /api/sports route; it is idempotent and
 * safe to call on every request.
 */

type TeamDef = { name: string; rating: number };

const LEAGUES: { league: string; leagueAr: string; teams: TeamDef[] }[] = [
  {
    league: 'Egyptian Premier League',
    leagueAr: 'الدوري المصري',
    teams: [
      { name: 'الأهلي', rating: 88 },
      { name: 'الزمالك', rating: 84 },
      { name: 'بيراميدز', rating: 82 },
      { name: 'المصري', rating: 74 },
      { name: 'الاتحاد السكندري', rating: 73 },
      { name: 'الإسماعيلي', rating: 72 },
      { name: 'سيراميكا كليوباترا', rating: 71 },
      { name: 'إنبي', rating: 70 }
    ]
  },
  {
    league: 'Premier League',
    leagueAr: 'الدوري الإنجليزي',
    teams: [
      { name: 'مانشستر سيتي', rating: 92 },
      { name: 'أرسنال', rating: 90 },
      { name: 'ليفربول', rating: 90 },
      { name: 'تشيلسي', rating: 84 },
      { name: 'مانشستر يونايتد', rating: 82 },
      { name: 'توتنهام', rating: 82 },
      { name: 'نيوكاسل', rating: 81 },
      { name: 'أستون فيلا', rating: 80 }
    ]
  },
  {
    league: 'La Liga',
    leagueAr: 'الدوري الإسباني',
    teams: [
      { name: 'ريال مدريد', rating: 92 },
      { name: 'برشلونة', rating: 90 },
      { name: 'أتلتيكو مدريد', rating: 86 },
      { name: 'أتلتيك بلباو', rating: 81 },
      { name: 'ريال سوسيداد', rating: 80 },
      { name: 'إشبيلية', rating: 78 },
      { name: 'فالنسيا', rating: 77 },
      { name: 'فياريال', rating: 80 }
    ]
  },
  {
    league: 'Saudi Pro League',
    leagueAr: 'الدوري السعودي',
    teams: [
      { name: 'الهلال', rating: 87 },
      { name: 'النصر', rating: 86 },
      { name: 'الاتحاد', rating: 84 },
      { name: 'الأهلي السعودي', rating: 83 },
      { name: 'الشباب', rating: 78 },
      { name: 'التعاون', rating: 76 }
    ]
  },
  {
    league: 'UEFA Champions League',
    leagueAr: 'دوري أبطال أوروبا',
    teams: [
      { name: 'ريال مدريد', rating: 92 },
      { name: 'مانشستر سيتي', rating: 92 },
      { name: 'بايرن ميونخ', rating: 89 },
      { name: 'باريس سان جيرمان', rating: 88 },
      { name: 'إنتر ميلان', rating: 87 },
      { name: 'برشلونة', rating: 90 },
      { name: 'ليفربول', rating: 90 },
      { name: 'بوروسيا دورتموند', rating: 84 }
    ]
  }
];

const MIN_UPCOMING = 8;
const SEED_BATCH = 10;
const SETTLE_AFTER_MS = 3 * 3600_000;

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

/** Plausible decimal odds from the rating gap, with a little jitter. */
export function oddsForMatch(homeRating: number, awayRating: number) {
  const diff = homeRating - awayRating;
  const jitter = () => (Math.random() - 0.5) * 0.2;
  const home = clamp(2.4 - diff * 0.09 + jitter(), 1.25, 6.0);
  const away = clamp(2.4 + diff * 0.09 + jitter(), 1.25, 6.0);
  const draw = clamp(3.3 + Math.abs(diff) * 0.03 + jitter(), 2.9, 4.6);
  return {
    oddsHome: Math.round(home * 100) / 100,
    oddsDraw: Math.round(draw * 100) / 100,
    oddsAway: Math.round(away * 100) / 100
  };
}

/** Pick a winner with probability proportional to the implied odds. */
export function pickWinner(odds: { oddsHome: number; oddsDraw: number; oddsAway: number }): 'HOME' | 'DRAW' | 'AWAY' {
  const wH = 1 / odds.oddsHome;
  const wD = 1 / odds.oddsDraw;
  const wA = 1 / odds.oddsAway;
  const r = Math.random() * (wH + wD + wA);
  if (r < wH) return 'HOME';
  if (r < wH + wD) return 'DRAW';
  return 'AWAY';
}

/** A plausible final score consistent with the winner. */
export function scoreFor(winner: 'HOME' | 'DRAW' | 'AWAY'): { homeScore: number; awayScore: number } {
  const goals = () => {
    const r = Math.random();
    return r < 0.3 ? 0 : r < 0.62 ? 1 : r < 0.86 ? 2 : r < 0.97 ? 3 : 4;
  };
  if (winner === 'DRAW') {
    const g = Math.min(goals(), 2);
    return { homeScore: g, awayScore: g };
  }
  let w = Math.max(1, goals());
  let l = goals();
  while (l >= w) l = goals();
  return winner === 'HOME' ? { homeScore: w, awayScore: l } : { homeScore: l, awayScore: w };
}

function pickTwo<T>(arr: T[]): [T, T] {
  const i = Math.floor(Math.random() * arr.length);
  let j = Math.floor(Math.random() * arr.length);
  while (j === i) j = Math.floor(Math.random() * arr.length);
  return [arr[i], arr[j]];
}

export async function maintainSportsCatalog(now = new Date()) {
  // 1. Started matches become LIVE.
  await prisma.sportsEvent.updateMany({
    where: { status: 'SCHEDULED', startsAt: { lte: now } },
    data: { status: 'LIVE' }
  });

  // 2. Auto-settle matches that ended so no prediction stays open forever.
  const stale = await prisma.sportsEvent.findMany({
    where: { status: { in: ['SCHEDULED', 'LIVE'] }, startsAt: { lt: new Date(now.getTime() - SETTLE_AFTER_MS) } },
    select: { id: true, oddsHome: true, oddsDraw: true, oddsAway: true }
  });
  for (const e of stale) {
    const winner = pickWinner(e);
    const { homeScore, awayScore } = scoreFor(winner);
    await settleEvent(e.id, homeScore, awayScore).catch(() => {});
  }

  // 3. Top up upcoming fixtures.
  const upcoming = await prisma.sportsEvent.count({
    where: { status: 'SCHEDULED', startsAt: { gt: now } }
  });
  if (upcoming >= MIN_UPCOMING) return { seeded: 0, settled: stale.length };

  const existing = await prisma.sportsEvent.findMany({
    where: { status: 'SCHEDULED', startsAt: { gt: now } },
    select: { homeTeam: true, awayTeam: true }
  });
  const taken = new Set(existing.map((e) => `${e.homeTeam}|${e.awayTeam}`));

  let seeded = 0;
  const kickoffs = [17, 19, 21, 22];
  for (let i = 0; i < SEED_BATCH; i++) {
    const def = LEAGUES[Math.floor(Math.random() * LEAGUES.length)];
    const [home, away] = pickTwo(def.teams);
    const key = `${home.name}|${away.name}`;
    if (taken.has(key)) continue;
    taken.add(key);

    const dayOffset = Math.floor(i / 2); // spread pairs over the next days
    const startsAt = new Date(now);
    startsAt.setDate(startsAt.getDate() + dayOffset);
    startsAt.setHours(kickoffs[Math.floor(Math.random() * kickoffs.length)], Math.random() < 0.5 ? 0 : 30, 0, 0);
    if (startsAt.getTime() <= now.getTime() + 3600_000) {
      startsAt.setTime(now.getTime() + (2 + i) * 3600_000);
    }

    const odds = oddsForMatch(home.rating, away.rating);
    await prisma.sportsEvent.create({
      data: {
        league: def.league,
        leagueAr: def.leagueAr,
        homeTeam: home.name,
        awayTeam: away.name,
        startsAt,
        ...odds
      }
    });
    seeded++;
  }
  return { seeded, settled: stale.length };
}
