import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { memberBalance, BALANCE_GLYPH, BALANCE_NAME } from '@/lib/v5/balance';
import { prisma } from '@/lib/db';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Account() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/v5/account');

  const balance = await memberBalance(me.id);
  const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { displayName: true } }).catch(() => null);
  const name = profile?.displayName || me.username;

  return (
    <div className="space-y-5">
      <section className="flex items-center gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-gold-400/50 bg-gold-500/15 text-2xl font-black text-gold-300">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-black">{name}</p>
          <p className="truncate text-xs text-white/45">@{me.username}</p>
          <p className="truncate text-[11px] text-white/35">{me.email}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-[11px] text-white/45">{ar ? BALANCE_NAME.ar : BALANCE_NAME.en}</p>
        <p className="mt-1 text-2xl font-black tabular-nums text-gold-300">
          {points(balance, lang)} {BALANCE_GLYPH}
        </p>
      </section>

      <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        <li>
          <Link href="/v5/activity" className="flex items-center justify-between px-4 py-3 text-sm text-white/80">
            <span>{ar ? 'نشاطي' : 'My activity'}</span>
            <span className="text-white/30">‹</span>
          </Link>
        </li>
        <li>
          <Link href="/v5/wallet" className="flex items-center justify-between px-4 py-3 text-sm text-white/80">
            <span>{ar ? 'حركات الرصيد' : 'Balance history'}</span>
            <span className="text-white/30">‹</span>
          </Link>
        </li>
        <li>
          <Link href="/v5/play" className="flex items-center justify-between px-4 py-3 text-sm text-white/80">
            <span>{ar ? 'الألعاب' : 'Games'}</span>
            <span className="text-white/30">‹</span>
          </Link>
        </li>
      </ul>

      <p className="px-1 text-[10px] leading-relaxed text-white/30">
        {ar
          ? 'المنصة ترفيهية: النقاط ملهاش قيمة نقدية ومفيش تحويل لفلوس.'
          : 'This is an entertainment platform: points have no cash value and never convert to money.'}
      </p>
    </div>
  );
}
