import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { memberBalances } from '@/lib/v5/balance';
import { V5_GAMES, V5_GAME_COUNT } from '@/lib/v5/games';
import { BalancePair } from '@/components/v5/Balances';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Home() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const balances = me ? await memberBalances(me.id) : null;
  const featured = V5_GAMES.slice(0, 6);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-gold-500/25 bg-gradient-to-b from-gold-500/10 to-transparent p-4">
        {balances ? (
          <BalancePair balances={balances} lang={lang} />
        ) : (
          <p className="text-center text-sm text-white/60">
            {ar ? 'ادخل عشان تلعب وتحفظ نقاطك.' : 'Sign in to play and keep your points.'}
          </p>
        )}
        <Link
          href="/v5/play"
          className="mt-4 block rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 py-3 text-center text-sm font-black text-black"
        >
          {ar ? 'العب دلوقتي' : 'Play now'}
        </Link>
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-white/80">{ar ? 'ألعاب' : 'Games'}</h2>
          <Link href="/v5/play" className="text-[11px] text-gold-300">
            {ar ? `كل الـ${V5_GAME_COUNT} لعبة` : `All ${V5_GAME_COUNT}`}
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-3">
          {featured.map((g) => (
            <li key={g.slug}>
              <Link href={`/casino/${g.slug}`} className="block rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <span className="text-2xl">{g.icon}</span>
                <p className="mt-2 text-sm font-bold">{ar ? g.titleAr : g.titleEn}</p>
                <p className="mt-0.5 text-[10px] text-white/40">{ar ? g.taglineAr : g.taglineEn}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        <h2 className="text-sm font-bold text-white/80">{ar ? 'قبل ما تبدأ' : 'Before you start'}</h2>
        <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-white/50">
          <li>{ar ? 'بتلعب بالنقاط الترفيهية، ولو خلصت فيه تعبئة مجانية كل يوم.' : 'You play with play points, and there is a free refill every day.'}</li>
          <li>{ar ? 'النقاط الترفيهية مبتتحولش لفلوس، ومفيش سحب.' : 'Play points never turn into money, and there is no cash out.'}</li>
          <li>{ar ? 'الشحن متوقف حاليًا.' : 'Top up is paused for now.'}</li>
        </ul>
      </section>

      <nav className="flex items-center justify-center gap-4 pb-2 text-[11px] text-white/35">
        <Link href="/v5/about">{ar ? 'إيه المنصة دي' : 'What this is'}</Link>
        <Link href="/v5/terms">{ar ? 'الشروط' : 'Terms'}</Link>
      </nav>
    </div>
  );
}
