import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { reasonLabel, playReasonLabel } from '@/lib/v5/copy';
import { POINTS, PLAY } from '@/lib/v5/balance';
import { prisma } from '@/lib/db';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Row = { id: string; amount: number; label: string; at: Date; store: string; tone: string };

export default async function V5Activity() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/v5/activity');

  // Only what actually happened: both ledgers for this member, newest first.
  const [earned, played] = await Promise.all([
    prisma.pointsLedger
      .findMany({
        where: { userId: me.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: { id: true, amount: true, reason: true, createdAt: true }
      })
      .catch(() => []),
    prisma.casinoLedger
      .findMany({
        where: { userId: me.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: { id: true, amount: true, reason: true, createdAt: true }
      })
      .catch(() => [])
  ]);

  const rows: Row[] = [
    ...earned.map((r) => ({ id: `p-${r.id}`, amount: r.amount, label: reasonLabel(r.reason, lang), at: r.createdAt, store: ar ? POINTS.ar : POINTS.en, tone: 'text-gold-300' })),
    ...played.map((r) => ({ id: `c-${r.id}`, amount: r.amount, label: playReasonLabel(r.reason, lang), at: r.createdAt, store: ar ? PLAY.ar : PLAY.en, tone: 'text-sky-300' }))
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 40);

  const fmtDate = (d: Date) =>
    new Intl.DateTimeFormat(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);

  return (
    <div className="space-y-2">
      <div className="rounded-md bg-white px-3 py-2.5 text-[#12305e]">
        <h1 className="font-sans text-[15px] font-black leading-tight">{ar ? 'نشاطي' : 'My activity'}</h1>
        <p className="mt-0.5 text-[10px] text-[#5b6b80]">
          {ar ? 'كل حركة على نقاطك ونقاطك الترفيهية.' : 'Every movement on your points and your play points.'}
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-md bg-white p-4 text-[11px] leading-relaxed text-[#5b6b80]">
          {ar ? 'لسه مفيش حركات. أول لعبة أو مكافأة هتظهر هنا.' : 'Nothing yet. Your first game or bonus will appear here.'}
        </p>
      ) : (
        <ul className="divide-y divide-[#e3e9f0] overflow-hidden rounded-md bg-white text-[#12305e]">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-bold text-[#12305e]">{r.label}</p>
                <p className="text-[10px] text-[#7a8798]">
                  {fmtDate(r.at)} <span className={'text-[#5b6b80]'}>· {r.store}</span>
                </p>
              </div>
              <span className={`shrink-0 text-xs font-black tabular-nums ${r.amount >= 0 ? 'text-[#1f7a1f]' : 'text-[#c0392b]'}`}>
                {r.amount >= 0 ? '+' : ''}
                {points(r.amount, lang)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
