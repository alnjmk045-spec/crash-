import Link from 'next/link';
import { AdSlot } from '@/components/AdSlot';
import { PlayBudget } from '@/components/games/PlayBudget';
import { AdSenseUnit } from '@/components/AdSense';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import type { GameType } from '@prisma/client';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { Avatar } from '@/components/Avatar';
import { fmt } from '@/lib/utils';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { pointsToEgp } from '@/lib/points';
import { ensureGames } from '@/lib/games/ensure';
import type { Lang } from '@/lib/i18n';
import { GameGlyph } from '@/components/games/GameGlyph';
import { catalogueWhere, gameHref } from '@/lib/games/catalogue';

export const dynamic = 'force-dynamic';

const CASINO_TYPES: GameType[] = [
  'CASINO_SLOTS',
  'CASINO_ROULETTE',
  'CASINO_DICE',
  'CASINO_CRASH',
  'CASINO_PLINKO',
  'CASINO_BLACKJACK'
];

const TYPE_LABEL: Record<string, { ar: string; en: string }> = {
  QUIZ: { ar: 'ذكاء', en: 'Quiz' },
  TRIVIA: { ar: 'معلومات', en: 'Trivia' },
  MEMORY: { ar: 'ذاكرة', en: 'Memory' },
  REACTION: { ar: 'سرعة', en: 'Reaction' },
  PUZZLE: { ar: 'ألغاز', en: 'Puzzle' },
  DAILY_CHALLENGE: { ar: 'تحدي اليوم', en: 'Daily' },
  ARCADE: { ar: 'أركيد', en: 'Arcade' },
  CASINO_SLOTS: { ar: 'كازينو', en: 'Casino' },
  CASINO_ROULETTE: { ar: 'كازينو', en: 'Casino' },
  CASINO_DICE: { ar: 'كازينو', en: 'Casino' },
  CASINO_CRASH: { ar: 'كازينو', en: 'Casino' },
  CASINO_PLINKO: { ar: 'كازينو', en: 'Casino' },
  CASINO_BLACKJACK: { ar: 'كازينو', en: 'Casino' }
};

const ACCENTS: Record<string, string> = {
  runner: 'rgba(232,182,76,0.55)',
  shooter: 'rgba(127,209,224,0.5)',
  stack: 'rgba(167,139,250,0.5)',
  breaker: 'rgba(255,140,90,0.5)',
  serpent: 'rgba(120,255,180,0.45)',
  blocks: 'rgba(120,180,255,0.5)',
  merge: 'rgba(232,182,76,0.5)',
  flight: 'rgba(255,214,120,0.5)',
  tiles: 'rgba(167,139,250,0.5)',
  moles: 'rgba(255,200,120,0.5)',
  aim: 'rgba(127,209,224,0.5)',
  balloons: 'rgba(255,140,180,0.45)',
  darts: 'rgba(232,182,76,0.55)',
  hoops: 'rgba(255,170,90,0.5)',
  pong: 'rgba(232,182,76,0.45)',
  tictactoe: 'rgba(167,139,250,0.45)',
  connect4: 'rgba(127,209,224,0.5)',
  minesweeper: 'rgba(120,255,180,0.45)',
  penalty: 'rgba(74,222,128,0.45)',
  sudoku: 'rgba(120,150,255,0.45)'
};

function accentOf(g: { type: string; config: unknown }): string {
  const cfg = (g.config ?? {}) as { engine?: string; accent?: string };
  if (cfg.accent) return cfg.accent;
  if (cfg.engine && ACCENTS[cfg.engine]) return ACCENTS[cfg.engine];
  if (g.type === 'QUIZ') return 'rgba(232,182,76,0.45)';
  return 'rgba(255,255,255,0.16)';
}

export default async function GamesPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  await ensureGames().catch(() => null);

  const settings = await getSettings().catch(() => null);
  const casinoOn = settings?.casinoEnabled === true;

  const weekStart = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [games, top] = await Promise.all([
    prisma.game.findMany({
      where: catalogueWhere(casinoOn),
      orderBy: { createdAt: 'asc' }
    }),
    prisma.gameSession.groupBy({
      by: ['userId'],
      where: { status: 'SUBMITTED', submittedAt: { gte: weekStart } },
      _sum: { score: true },
      orderBy: { _sum: { score: 'desc' } },
      take: 5
    })
  ]);

  const users = await prisma.user.findMany({
    where: { id: { in: top.map((t) => t.userId) } },
    select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } }
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-ink-fade p-6 sm:p-8">
        <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-gold-500/15 blur-3xl" />
        <span className="chip-gold">{lang === 'ar' ? 'مكافآت حقيقية — بلا رهان أو دفع' : 'Real rewards — no betting, no pay-to-win'}</span>
        <h1 className="mt-3 font-display text-3xl font-black text-white sm:text-4xl">
          {lang === 'ar' ? 'ألعاب وتحديات' : 'Games & challenges'}
        </h1>
        <p className="mt-2 text-sm font-bold text-gold-300">
          {games.length} {lang === 'ar' ? 'لعبة متاحة دلوقتي' : 'games available right now'}
        </p>
        <p className="mt-2 max-w-2xl text-sm text-white/60">
          {lang === 'ar'
            ? 'العب، اجمع نقاط، وحوّلها فلوس في المحفظة. كل 100 نقطة = 1 جنيه — والنتائج متحقّقة على الخادم.'
            : 'Play, collect points, cash them out in the wallet. 100 points = 1 EGP; scores are verified server-side.'}
        </p>
        {me && (
          <p className="mt-3 text-xs text-gold-300">
            {lang === 'ar' ? 'رصيدك:' : 'Your balance:'} {fmt(me.pointsBalance)} ★
            <span className="ms-2 text-white/40">
              (≈ {pointsToEgp(me.pointsBalance).toLocaleString('ar-EG')} جنيه)
            </span>
          </p>
        )}
      </header>

      {/* How long they have actually played today, from real sessions. */}
      <PlayBudget />

      <section className="mx-auto max-w-md">
        <AdSlot placement="GAME" />
        <AdSenseUnit format="horizontal" className="mt-4" />
        <AdsterraNativeBanner className="mt-4" />
      </section>

      <section>
        <h2 className="heading mb-3">{lang === 'ar' ? 'اختر لعبة' : 'Pick a game'}</h2>
        {games.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-sm text-white/40">
            {lang === 'ar' ? 'لا توجد ألعاب متاحة حاليًا.' : 'No games available right now.'}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {games.map((g) => (
              <Link
                key={g.id}
                href={gameHref(g)}
                className="group relative overflow-hidden rounded-3xl border border-white/[0.07] bg-ink-850/70 transition hover:-translate-y-0.5 hover:border-gold-500/40 hover:shadow-[0_20px_60px_-30px_rgba(232,182,76,0.6)]"
              >
                <div
                  className="relative h-28 overflow-hidden"
                  style={{
                    background: `radial-gradient(120% 140% at 15% 0%, ${accentOf(g)} 0%, rgba(7,8,12,0.9) 62%, #07080c 100%)`
                  }}
                >
                  <div className="absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:22px_22px]" />
                  <span className="absolute bottom-2 end-3 grid h-12 w-12 place-items-center rounded-xl border border-gold-500/30 bg-black/40 text-gold-300 shadow-[0_0_24px_rgba(0,0,0,0.6)]">
                    <GameGlyph type={g.type} className="h-6 w-6" />
                  </span>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -bottom-3 start-2 select-none font-display text-6xl font-black leading-none text-white/[0.06]"
                  >
                    {(lang === 'ar' ? g.titleAr : g.titleEn).slice(0, 1)}
                  </span>
                  <span className="absolute start-3 top-3 chip-gold text-[10px]">
                    {TYPE_LABEL[g.type]?.[lang] || g.type}
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="font-display text-lg font-bold text-white">
                    {lang === 'ar' ? g.titleAr : g.titleEn}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/50">{g.description}</p>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="text-gold-300">
                      {g.type.startsWith('CASINO_') ? (lang === 'ar' ? 'بالنقاط ★' : 'Play with points ★') : `+${g.pointsReward} ★`}
                    </span>
                    <span className="font-semibold text-white/50 transition group-hover:text-gold-300">
                      {lang === 'ar' ? 'العب الآن →' : 'Play now →'}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {/* Leaderboards are disabled per the owner's decision (see lib/feature-flags). */}
        {LEADERBOARD_ENABLED && (
        <div className="panel p-5">
          <h2 className="font-display text-lg font-bold text-white">
            {lang === 'ar' ? 'لوحة المتصدرين الأسبوعية' : 'Weekly leaderboard'}
          </h2>
          <div className="mt-3 space-y-2">
            {top.length === 0 && <p className="text-xs text-white/40">{lang === 'ar' ? 'لا نتائج هذا الأسبوع بعد.' : 'No results this week yet.'}</p>}
            {top.map((row, i) => {
              const u = userMap.get(row.userId);
              if (!u) return null;
              const name = u.profile?.displayName || u.username;
              return (
                <div key={row.userId} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-900/50 px-3 py-2">
                  <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${i === 0 ? 'bg-gold-sheen text-ink-950' : 'bg-white/[0.06] text-white/60'}`}>
                    {i + 1}
                  </span>
                  <Avatar src={u.profile?.avatarUrl} name={name} size={28} />
                  <Link href={`/u/${u.username}`} className="flex-1 truncate text-xs font-semibold text-white hover:text-gold-200">
                    {name}
                  </Link>
                  <span className="text-xs font-bold text-gold-300">{fmt(row._sum.score || 0)}</span>
                </div>
              );
            })}
          </div>
        </div>
        )}

        <div className="panel p-5">
          <h2 className="font-display text-lg font-bold text-white">{lang === 'ar' ? 'قواعد النقاط' : 'Points rules'}</h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-white/55">
            <li>• {lang === 'ar' ? 'حد أقصى 150 نقطة من الألعاب يوميًا.' : 'Max 150 points from games per day.'}</li>
            <li>• {lang === 'ar' ? 'النتائج تُحتسب على الخادم لمنع التلاعب.' : 'Scores are computed server-side to prevent cheating.'}</li>
            <li>• {lang === 'ar' ? 'تحدي اليوم مرة واحدة كل 24 ساعة.' : 'Daily challenge is once per 24 hours.'}</li>
            <li>• {lang === 'ar' ? 'النقاط ليست أموالًا ولا تُصرف نقديًا.' : 'Points are not money and cannot be cashed out.'}</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
