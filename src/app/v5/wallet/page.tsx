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

  const rowsFor = (rows: { id: string; amount: number; reason: string; createdAt: Date }[], label: (r: string, l: Lang) => string, glyph: string) =>
    rows.length === 0 ? (
      <p className="px-3 py-4 text-[11px] text-[#5b6b80]">{ar ? 'مفيش حركات لسه.' : 'No movements yet.'}</p>
    ) : (
      <ul>
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 border-b border-[#e3e9f0] px-3 py-2 last:border-b-0">
            <div className="min-w-0">
              <p className="truncate text-[11.5px] font-bold text-[#12305e]">{label(r.reason, lang)}</p>
              <p className="text-[10px] text-[#7a8798]">{fmtDate(r.createdAt)}</p>
            </div>
            <span className={`shrink-0 text-[12px] font-black tabular-nums ${r.amount >= 0 ? 'text-[#1f7a1f]' : 'text-[#c0392b]'}`}>
              {r.amount >= 0 ? '+' : ''}
              {points(r.amount, lang)} {glyph}
            </span>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="space-y-2">
      <div className="rounded-md bg-white text-[#12305e]">
        <div className="flex items-center justify-between px-3 pb-2 pt-3">
          <h1 className="text-[15px] font-black">{ar ? 'رصيدي' : 'My balance'}</h1>
          <span className="text-[10px] text-[#5b6b80]">{ar ? 'الشحن والسحب متوقفين' : 'Top up and cash out paused'}</span>
        </div>

        <div className="mx-3 flex overflow-hidden rounded-md border border-[#d5dfe9]">
          <span className="flex-1 bg-[#276aa5] py-1.5 text-center text-[11px] font-black text-white">
            {ar ? POINTS.ar : POINTS.en}
          </span>
          <span className="flex-1 bg-[#e9eef2] py-1.5 text-center text-[11px] font-bold text-[#224f7c]">
            {ar ? PLAY.ar : PLAY.en}
          </span>
        </div>

        <div className="flex items-baseline justify-between px-3 py-2.5">
          <span className="text-[11px] font-bold text-[#5b6b80]">{ar ? POINTS.ar : POINTS.en}</span>
          <span className="text-[20px] font-black tabular-nums text-[#12305e]">
            {points(balances.points, lang)} <span className="text-[#7eac2f]">{POINTS.glyph}</span>
          </span>
        </div>
        {rowsFor(earned, reasonLabel, POINTS.glyph)}
      </div>

      <div className="rounded-md bg-white text-[#12305e]">
        <div className="flex items-baseline justify-between px-3 pb-1 pt-3">
          <span className="text-[11px] font-bold text-[#5b6b80]">{ar ? PLAY.ar : PLAY.en}</span>
          <span className="text-[20px] font-black tabular-nums text-[#12305e]">
            {points(balances.chips, lang)} <span className="text-[#276aa5]">{PLAY.glyph}</span>
          </span>
        </div>
        <p className="px-3 pb-1.5 text-[10px] text-[#7a8798]">
          {ar ? 'اللي بتلعب بيه. مبتتحولش لفلوس.' : 'What you play with. Never turns into money.'}
        </p>
        {rowsFor(played, playReasonLabel, '')}
      </div>

      <Link href="/v5/activity" className="block rounded-md bg-[#7eac2f] py-2.5 text-center text-[12px] font-black text-white">
        {ar ? 'كل نشاطك' : 'Your full activity'}
      </Link>
    </div>
  );
}
