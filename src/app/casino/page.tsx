import Link from 'next/link';
import { points } from '@/lib/format/money';
import { PageHero } from '@/components/PageHero';
import { SlugArt } from '@/components/casino/SlugArt';
import { LOBBY_ART, TILE_ART } from '@/lib/casino/art';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { CASINO_LIMITS } from '@/lib/casino';
import { GAMES, GAME_CATEGORIES } from '@/lib/games/registry';
import { getSettings } from '@/lib/settings';
import { fmt } from '@/lib/utils';
import { getChipBalance } from '@/lib/chips';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Casino' };

export default async function CasinoLobby() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const settings = await getSettings().catch(() => null);
  if (settings?.casinoEnabled === false) redirect('/games');

  const dayStart = new Date(Date.now() - 24 * 3600 * 1000);
  const [recent, top] = me
    ? await Promise.all([
        prisma.casinoBet.findMany({
          where: { userId: me.id, status: 'SETTLED' },
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: { id: true, game: true, betPoints: true, payoutPoints: true, multiplier: true, createdAt: true }
        }),
        prisma.casinoBet.groupBy({
          by: ['userId'],
          where: { status: 'SETTLED', createdAt: { gte: dayStart } },
          _sum: { payoutPoints: true },
          orderBy: { _sum: { payoutPoints: 'desc' } },
          take: 5
        })
      ])
    : [[], []];

  const topUsers = await prisma.user.findMany({
    where: { id: { in: top.map((t) => t.userId) } },
    select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } }
  });
  const topMap = new Map(topUsers.map((u) => [u.id, u]));

  const enabled = settings?.casinoEnabled === true && settings.gamesEnabled !== false;
  const chips = me ? await getChipBalance(me.id) : 0;

  return (
    <div className="casino-shell space-y-10">
      <div className="casino-lobby-bg">
      <PageHero
        art="/3d/obj-chips.webp"
        kicker={lang === 'ar' ? 'كازينو النقاط الترفيهية، لعب فقط، بلا فلوس' : 'Entertainment Points Casino, play money only'}
        icon="♛"
        title={lang === 'ar' ? 'قاعة الألعاب' : 'The Game Floor'}
        titleClassName="fx-title-body"
        sub={
          lang === 'ar'
              ? `${GAMES.length} لعبة في ${GAME_CATEGORIES.length} فئات: كلاسيك كازينو، ألعاب أصلية حديثة، وألعاب مهارة. كل جولة تُحسب على الخادم من بذرة عادلة قابلة للتحقق.`
              : `${GAMES.length} games across ${GAME_CATEGORIES.length} categories: classic casino, modern originals, and skill games. Every round is settled server-side from a provably-fair seed.`
        }
      >
          {me ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="casino-stat flex flex-col items-start gap-1 text-start">
                <span
                  className="text-[11px] uppercase tracking-widest text-white/45"
                  style={{ unicodeBidi: 'plaintext' }}
                >
                  {lang === 'ar' ? 'النقاط الترفيهية (بلا قيمة نقدية)' : 'Entertainment points (no cash value)'}
                </span>
                <span className="whitespace-nowrap text-2xl font-black text-gold-300">{points(chips, lang)} 🪙</span>
              </div>
              <Link href="/wallet" className="chip-btn">
                {lang === 'ar' ? 'المحفظة' : 'Wallet'}
              </Link>
              <Link href="/account/transactions" className="chip-btn">
                {lang === 'ar' ? 'سجل المعاملات' : 'History'}
              </Link>
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/login" className="chip-btn chip-btn-active">
                {lang === 'ar' ? 'سجّل الدخول للعب' : 'Sign in to play'}
              </Link>
              <Link href="/register" className="chip-btn">
                {lang === 'ar' ? 'حساب جديد' : 'Create account'}
              </Link>
            </div>
          )}
      </PageHero>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOBBY_ART.mobile} alt="" className="casino-lobby-art" loading="lazy" decoding="async" />
      </div>

      {!enabled && (
        <div className="rounded-2xl border border-ruby-500/40 bg-ruby-500/10 px-5 py-4 text-sm text-ruby-300">
          {lang === 'ar' ? 'الكازينو متوقف مؤقتًا من الإدارة.' : 'Casino is temporarily disabled by the admins.'}
        </div>
      )}

      {/* Category jump nav */}
      <nav className="flex flex-wrap gap-2">
        {GAME_CATEGORIES.map((c) => (
          <a
            key={c.key}
            href={`#${c.key}`}
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-bold text-white/70 transition hover:border-gold-500/50 hover:text-gold-200"
          >
            {lang === 'ar' ? c.titleAr : c.titleEn}
            <span className="ms-2 text-white/35">{GAMES.filter((g) => g.category === c.key).length}</span>
          </a>
        ))}
      </nav>

      {GAME_CATEGORIES.map((cat) => {
        const list = GAMES.filter((g) => g.category === cat.key);
        return (
          <section key={cat.key} id={cat.key} className="scroll-mt-24">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-black text-white">{lang === 'ar' ? cat.titleAr : cat.titleEn}</h2>
                <p className="mt-1 text-xs text-white/45">{lang === 'ar' ? cat.blurbAr : cat.blurbEn}</p>
              </div>
              <span className="text-[11px] text-white/35">
                {lang === 'ar'
                  ? `الحد ${CASINO_LIMITS.minBet} ★ — ${fmt(CASINO_LIMITS.maxBet)} ★`
                  : `Min ${CASINO_LIMITS.minBet} ★ — Max ${fmt(CASINO_LIMITS.maxBet)} ★`}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {list.map((g) => {
                const href = !enabled
                  ? '#'
                  : g.mode === 'skill'
                    ? `/skill/${g.slug}`
                    : `/casino/${g.slug}`;
                return (
                  <Link
                    key={g.slug}
                    href={href}
                    aria-disabled={!enabled}
                    className="casino-card casino-card--art fx-casino-tile fx-rise group relative overflow-hidden p-5"
                  >
                    <div className="pointer-events-none absolute inset-0 bg-glass-sheen opacity-0 transition group-hover:opacity-100" />
                    {(() => {
                      const art = TILE_ART[g.slug];
                      return (
                        <div className={`fx-tile-art${art ? ' fx-tile-art--photo' : ''}`}>
                          {art ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={art.src}
                              srcSet={`${art.src400} 400w, ${art.src800} 800w`}
                              sizes="(min-width: 1280px) 300px, (min-width: 1024px) 30vw, (min-width: 640px) 44vw, 88vw"
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <SlugArt slug={g.slug} className="h-full w-full" />
                          )}
                        </div>
                      );
                    })()}
                    <div className="relative mt-3 flex items-start justify-between">
                      <span className="rounded-full border border-white/15 bg-black/30 px-2 py-1 text-[10px] font-bold text-white/70">
                        {g.mode === 'skill' ? (lang === 'ar' ? 'مهارة' : 'Skill') : `${lang === 'ar' ? 'عائد اللاعب' : 'Player RTP'} ${g.rtp}`}
                      </span>
                    </div>
                    <h3 className="relative mt-4 font-display text-lg font-black text-white">
                      {lang === 'ar' ? g.titleAr : g.titleEn}
                    </h3>
                    <p className="relative mt-1 line-clamp-2 text-xs leading-relaxed text-white/60">
                      {lang === 'ar' ? g.taglineAr : g.taglineEn}
                    </p>
                    <span className="relative mt-4 inline-flex items-center gap-1 text-xs font-bold text-gold-300">
                      {g.mode === 'skill'
                        ? lang === 'ar' ? 'ابدأ التحدي' : 'Start challenge'
                        : lang === 'ar' ? 'ادخل الطاولة' : 'Enter table'}
                      <span aria-hidden>→</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="casino-card p-5">
          <h3 className="mb-3 font-display text-lg font-black text-white">
            {lang === 'ar' ? 'آخر جولاتك' : 'Your last rounds'}
          </h3>
          {recent.length === 0 ? (
            <p className="text-sm text-white/40">
              {lang === 'ar' ? 'لا توجد جولات بعد — ابدأ بطاولة.' : 'No rounds yet — start at a table.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {recent.map((r) => {
                const win = r.payoutPoints > r.betPoints;
                return (
                  <li key={r.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm">
                    <span className="font-bold text-white/80">{r.game}</span>
                    <span className="text-white/50">{r.multiplier}×</span>
                    <span className={win ? 'font-black text-jade-400' : 'font-black text-ruby-400'}>
                      {win ? '+' : ''}
                      {fmt(r.payoutPoints - r.betPoints)} ★
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="casino-card p-5">
          <h3 className="mb-3 font-display text-lg font-black text-white">
            {lang === 'ar' ? 'أفضل اللاعبين اليوم' : 'Top players today'}
          </h3>
          {top.length === 0 ? (
            <p className="text-sm text-white/40">
              {lang === 'ar' ? 'اللوحة فاضية — كن الأول.' : 'Leaderboard is empty — be the first.'}
            </p>
          ) : (
            <ol className="space-y-2">
              {top.map((t, i) => {
                const u = topMap.get(t.userId);
                return (
                  <li key={t.userId} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                    <span className="w-5 text-center font-black text-gold-400">{i + 1}</span>
                    <span className="flex-1 truncate text-sm font-bold text-white/85">
                      {u?.profile?.displayName || u?.username || '—'}
                    </span>
                    <span className="text-sm font-black text-gold-300">{fmt(t._sum.payoutPoints ?? 0)} ★</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      <p className="text-center text-[11px] leading-relaxed text-white/30">
        {lang === 'ar'
          ? 'اللعب بالنقاط فقط. لا إيداع أو سحب أموال حقيقية داخل الكازينو. الحد اليومي للخسارة محدد لحماية حسابك.'
          : 'Points only. No real-money deposits or withdrawals inside the casino. Daily loss is capped to protect your account.'}
      </p>
    </div>
  );
}
