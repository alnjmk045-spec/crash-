import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { CASINO_GAMES, CASINO_LIMITS } from '@/lib/casino';
import { getSettings } from '@/lib/settings';
import { fmt } from '@/lib/utils';
import { pointsToEgp } from '@/lib/points';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Casino' };

export default async function CasinoLobby() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const settings = await getSettings().catch(() => null);
  // Points-only casino: enabled by default. An admin can switch it off from
  // /admin/settings (casinoEnabled = false) and the lobby disappears.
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

  const enabled = settings?.gamesEnabled !== false;

  return (
    <div className="casino-shell space-y-8">
      <header className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-casino-royal p-6 sm:p-10">
        <div className="pointer-events-none absolute -end-20 -top-24 h-72 w-72 rounded-full bg-neon-violet/25 blur-3xl" />
        <div className="pointer-events-none absolute -start-24 bottom-0 h-64 w-64 rounded-full bg-neon-cyan/20 blur-3xl" />
        <div className="relative">
          <span className="chip-gold">
            {lang === 'ar' ? 'كازينو النقاط — بلا فلوس حقيقية' : 'Points Casino — no real money'}
          </span>
          <h1 className="mt-4 font-display text-4xl font-black tracking-tight text-white sm:text-5xl">
            {lang === 'ar' ? 'قاعة الألعاب' : 'The Game Floor'}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/65">
            {lang === 'ar'
              ? 'العب بنقاط حسابك على ماكينات الحظ، الروليت، النرد، كراش، بلينكو، وبلاج جاك. كل جولة عادلة وقابلة للتحقق (Provably Fair)، والنتائج تُحسب على الخادم.'
              : 'Play your account points on slots, roulette, dice, crash, plinko and blackjack. Every round is provably fair and settled server-side.'}
          </p>
          {me ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="casino-stat">
                <span className="text-[11px] uppercase tracking-widest text-white/45">
                  {lang === 'ar' ? 'رصيدك' : 'Balance'}
                </span>
                <span className="text-2xl font-black text-gold-300">{fmt(me.pointsBalance)} ★</span>
                <span className="text-xs text-white/40">≈ {pointsToEgp(me.pointsBalance).toLocaleString('ar-EG')} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
              </div>
              <Link href="/wallet" className="chip-btn">
                {lang === 'ar' ? 'المحفظة' : 'Wallet'}
              </Link>
              <Link href="/games" className="chip-btn">
                {lang === 'ar' ? 'ألعاب النقاط' : 'Points games'}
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
        </div>
      </header>

      {!enabled && (
        <div className="rounded-2xl border border-ruby-500/40 bg-ruby-500/10 px-5 py-4 text-sm text-ruby-300">
          {lang === 'ar' ? 'الكازينو متوقف مؤقتًا من الإدارة.' : 'Casino is temporarily disabled by the admins.'}
        </div>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="font-display text-2xl font-black text-white">
            {lang === 'ar' ? 'اختر طاولتك' : 'Choose your table'}
          </h2>
          <span className="text-xs text-white/40">
            {lang === 'ar'
              ? `الحد الأدنى ${CASINO_LIMITS.minBet} ★ — الأقصى ${fmt(CASINO_LIMITS.maxBet)} ★`
              : `Min ${CASINO_LIMITS.minBet} ★ — Max ${fmt(CASINO_LIMITS.maxBet)} ★`}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CASINO_GAMES.map((g) => (
            <Link
              key={g.slug}
              href={enabled ? `/casino/${g.slug}` : '#'}
              aria-disabled={!enabled}
              className={`casino-card group relative overflow-hidden bg-gradient-to-br ${g.accent} p-5 transition hover:-translate-y-1 hover:shadow-[0_20px_60px_-20px_rgba(212,175,55,0.45)]`}
            >
              <div className="pointer-events-none absolute inset-0 bg-glass-sheen opacity-0 transition group-hover:opacity-100" />
              <div className="relative flex items-start justify-between">
                <span className="text-4xl drop-shadow-lg">{g.icon}</span>
                <span className="rounded-full border border-white/15 bg-black/30 px-2 py-1 text-[10px] font-bold text-white/70">
                  RTP {g.rtp}
                </span>
              </div>
              <h3 className="relative mt-4 font-display text-xl font-black text-white">
                {lang === 'ar' ? g.titleAr : g.titleEn}
              </h3>
              <p className="relative mt-1 text-xs leading-relaxed text-white/60">
                {lang === 'ar' ? g.taglineAr : g.taglineEn}
              </p>
              <span className="relative mt-4 inline-flex items-center gap-1 text-xs font-bold text-gold-300">
                {lang === 'ar' ? 'ادخل الطاولة' : 'Enter table'}
                <span aria-hidden>→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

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
          ? 'اللعب بالنقاط فقط. لا يتم إيداع أو سحب أموال حقيقية داخل الكازينو. الحد اليومي للخسارة محدود لحماية حسابك.'
          : 'Points only. No real-money deposits or withdrawals inside the casino. Daily loss is capped to protect your account.'}
      </p>
    </div>
  );
}
