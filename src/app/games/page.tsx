import Link from 'next/link';
import { AdSlot } from '@/components/AdSlot';
import { AdSenseUnit } from '@/components/AdSense';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import type { GameType } from '@prisma/client';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { Avatar } from '@/components/Avatar';
import { fmt } from '@/lib/utils';
import { pointsToEgp } from '@/lib/points';
import type { Lang } from '@/lib/i18n';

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
  CASINO_SLOTS: { ar: 'كازينو', en: 'Casino' },
  CASINO_ROULETTE: { ar: 'كازينو', en: 'Casino' },
  CASINO_DICE: { ar: 'كازينو', en: 'Casino' },
  CASINO_CRASH: { ar: 'كازينو', en: 'Casino' },
  CASINO_PLINKO: { ar: 'كازينو', en: 'Casino' },
  CASINO_BLACKJACK: { ar: 'كازينو', en: 'Casino' }
};

export default async function GamesPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  const settings = await getSettings().catch(() => null);
  const casinoOn = settings?.casinoEnabled === true;

  const weekStart = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [games, top] = await Promise.all([
    prisma.game.findMany({
      where: casinoOn
        ? { active: true }
        : { active: true, type: { notIn: CASINO_TYPES } },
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

      <section className="mx-auto max-w-md">
        <AdSlot placement="GAME" />
        <AdSenseUnit format="horizontal" className="mt-4" />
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
                href={g.type.startsWith('CASINO_') ? `/casino/${g.slug}` : `/games/${g.slug}`}
                className="group rounded-2xl border border-white/[0.06] bg-ink-850/70 p-5 transition hover:border-gold-500/35 hover:shadow-card"
              >
                <div className="flex items-start justify-between">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-gold-500/12 text-2xl">
                    {g.icon || '🎮'}
                  </div>
                  <span className="chip text-[10px]">{TYPE_LABEL[g.type]?.[lang] || g.type}</span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-white">
                  {lang === 'ar' ? g.titleAr : g.titleEn}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-white/50">{g.description}</p>
                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <span className="text-gold-300">
                    {g.type.startsWith('CASINO_') ? (lang === 'ar' ? 'بالنقاط ★' : 'Play with points ★') : `+${g.pointsReward} ★`}
                  </span>
                  <span className="font-semibold text-white/50 group-hover:text-gold-300">
                    {lang === 'ar' ? 'العب الآن →' : 'Play now →'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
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
