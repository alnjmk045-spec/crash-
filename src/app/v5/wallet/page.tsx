import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { memberBalance, BALANCE_GLYPH, BALANCE_NAME } from '@/lib/v5/balance';
import { reasonLabel } from '@/lib/v5/copy';
import { prisma } from '@/lib/db';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Wallet() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/v5/wallet');

  const balance = await memberBalance(me.id);
  const rows = await prisma.pointsLedger
    .findMany({
      where: { userId: me.id },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: { id: true, amount: true, reason: true, createdAt: true }
    })
    .catch(() => []);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-gold-500/25 bg-gradient-to-b from-gold-500/10 to-transparent p-5 text-center">
        <p className="text-xs text-white/50">{ar ? BALANCE_NAME.ar : BALANCE_NAME.en}</p>
        <p className="mt-1 text-4xl font-black tabular-nums text-gold-300">
          {points(balance, lang)} <span className="text-2xl">{BALANCE_GLYPH}</span>
        </p>
        <p className="mt-3 text-[11px] leading-relaxed text-white/45">
          {ar
            ? 'الشحن والسحب متوقفين حاليًا. الصفحة دي بتقرأ رصيدك وسجله، ومفيش فيها أي زرار بيصرف.'
            : 'Top up and withdrawal are paused. This page reads your balance and its history, and has no button that spends.'}
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-white/80">{ar ? 'آخر الحركات' : 'Recent movements'}</h2>
        {rows.length === 0 ? (
          <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-[11px] text-white/45">
            {ar ? 'مفيش حركات على رصيدك لسه.' : 'No movements on your balance yet.'}
          </p>
        ) : (
          <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white/80">{reasonLabel(r.reason, lang)}</p>
                  <p className="text-[10px] text-white/35">
                    {new Intl.DateTimeFormat(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(r.createdAt)}
                  </p>
                </div>
                <span className={`shrink-0 text-xs font-black tabular-nums ${r.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {r.amount >= 0 ? '+' : ''}
                  {points(r.amount, lang)} {BALANCE_GLYPH}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/v5/activity" className="block rounded-xl border border-white/10 py-3 text-center text-xs font-bold text-white/70">
        {ar ? 'كل نشاطك' : 'Your full activity'}
      </Link>
    </div>
  );
}
