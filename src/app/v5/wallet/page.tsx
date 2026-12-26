import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { memberBalances, POINTS, PLAY } from '@/lib/v5/balance';
import { reasonLabel, playReasonLabel } from '@/lib/v5/copy';
import { prisma } from '@/lib/db';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Wallet() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/v5/wallet');

  const balances = await memberBalances(me.id);
  const [earned, played] = await Promise.all([
    prisma.pointsLedger
      .findMany({
        where: { userId: me.id },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: { id: true, amount: true, reason: true, createdAt: true }
      })
      .catch(() => []),
    prisma.casinoLedger
      .findMany({
        where: { userId: me.id },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: { id: true, amount: true, reason: true, createdAt: true }
      })
      .catch(() => [])
  ]);

  const fmtDate = (d: Date) =>
    new Intl.DateTimeFormat(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);

  const rowsFor = (rows: { id: string; amount: number; reason: string; createdAt: Date }[], label: (r: string, l: Lang) => string, glyph: string, tone: string) =>
    rows.length === 0 ? (
      <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-[11px] text-white/45">
        {ar ? 'مفيش حركات لسه.' : 'No movements yet.'}
      </p>
    ) : (
      <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white/80">{label(r.reason, lang)}</p>
              <p className="text-[10px] text-white/35">{fmtDate(r.createdAt)}</p>
            </div>
            <span className={`shrink-0 text-xs font-black tabular-nums ${r.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {r.amount >= 0 ? '+' : ''}
              {points(r.amount, lang)} {glyph}
            </span>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-black">{ar ? 'رصيدي' : 'My balance'}</h1>
        <p className="mt-1 text-[11px] text-white/45">{ar ? 'الشحن والسحب متوقفين حاليًا.' : 'Top up and cash out are paused for now.'}</p>
      </header>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-white/80">
            {ar ? POINTS.ar : POINTS.en} <span className="text-gold-300">{POINTS.glyph}</span>
          </h2>
          <p className="text-lg font-black tabular-nums text-gold-300">{points(balances.points, lang)}</p>
        </div>
        {rowsFor(earned, reasonLabel, POINTS.glyph, 'gold')}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-white/80">
            {ar ? PLAY.ar : PLAY.en} <span className="text-sky-300">{PLAY.glyph}</span>
          </h2>
          <p className="text-lg font-black tabular-nums text-sky-300">{points(balances.chips, lang)}</p>
        </div>
        <p className="text-[10px] text-white/35">{ar ? 'اللي بتلعب بيه. مبتتحولش لفلوس.' : 'What you play with. Never turns into money.'}</p>
        {rowsFor(played, playReasonLabel, PLAY.glyph, 'sky')}
      </section>

      <Link href="/v5/activity" className="block rounded-xl border border-white/10 py-3 text-center text-xs font-bold text-white/70">
        {ar ? 'كل نشاطك' : 'Your full activity'}
      </Link>
    </div>
  );
}
