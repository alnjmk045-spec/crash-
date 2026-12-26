import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { memberBalance, BALANCE_GLYPH, BALANCE_NAME } from '@/lib/v5/balance';
import { V5_GAMES, V5_GAME_COUNT } from '@/lib/v5/games';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Home() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const balance = me ? await memberBalance(me.id) : null;
  const featured = V5_GAMES.slice(0, 4);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-gold-500/25 bg-gradient-to-b from-gold-500/10 to-transparent p-5">
        <p className="text-xs text-white/50">{ar ? BALANCE_NAME.ar : BALANCE_NAME.en}</p>
        <p className="mt-1 text-4xl font-black tabular-nums text-gold-300">
          {balance === null ? '—' : points(balance, lang)} <span className="text-2xl">{BALANCE_GLYPH}</span>
        </p>
        <p className="mt-3 text-[11px] leading-relaxed text-white/45">
          {ar
            ? 'ده الرقم اللي بتلعب بيه، وهو نفسه في كل صفحة على الموقع. مفيش رصيد تاني.'
            : 'This is the number you play with, and it is the same number on every page. There is no other balance.'}
        </p>
        <Link href="/v5/play" className="mt-4 block rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 py-3 text-center text-sm font-black text-black">
          {ar ? 'العب' : 'Play'}
        </Link>
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-white/80">{ar ? 'ألعاب بتفتح' : 'Games that open'}</h2>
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
        <h2 className="text-sm font-bold text-white/80">{ar ? 'إيه اللي في المنصة' : 'What is here'}</h2>
        <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-white/50">
          <li>{ar ? `• ${V5_GAME_COUNT} لعبة، كلها بتفتح وبتحسب على السيرفر.` : `• ${V5_GAME_COUNT} games, every one opens and settles on the server.`}</li>
          <li>{ar ? '• رصيد واحد بس، ومفيش تحويل لفلوس.' : '• One balance only, and no conversion to money.'}</li>
          <li>{ar ? '• الشحن والسحب متوقفين، والصفحة دي بتقرأ رصيدك بس.' : '• Top up and withdrawal are paused; this page only reads your balance.'}</li>
        </ul>
      </section>
    </div>
  );
}
