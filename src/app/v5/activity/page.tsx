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
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-black">{ar ? 'نشاطي' : 'My activity'}</h1>
        <p className="mt-1 text-[11px] text-white/45">
          {ar ? 'كل حركة على نقاطك ونقاطك الترفيهية.' : 'Every movement on your points and your play points.'}
        </p>
      </header>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-[11px] leading-relaxed text-white/45">
          {ar ? 'لسه مفيش حركات. أول لعبة أو مكافأة هتظهر هنا.' : 'Nothing yet. Your first game or bonus will appear here.'}
        </p>
      ) : (
        <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white/80">{r.label}</p>
                <p className="text-[10px] text-white/35">
                  {fmtDate(r.at)} <span className={r.tone}>· {r.store}</span>
                </p>
              </div>
              <span className={`shrink-0 text-xs font-black tabular-nums ${r.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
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
