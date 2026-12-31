import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { memberBalances } from '@/lib/v5/balance';
import { BalancePair } from '@/components/v5/Balances';
import { prisma } from '@/lib/db';
import { V5_GAME_COUNT } from '@/lib/v5/games';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Account() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/v5/account');

  const balances = await memberBalances(me.id);
  const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { displayName: true } }).catch(() => null);
  const name = profile?.displayName || me.username;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-gold-400/50 bg-gold-500/15 text-xl font-black text-gold-300">
            {name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-black leading-tight">{name}</p>
            <p className="mt-0.5 truncate text-[11px] leading-tight text-white/45">@{me.username}</p>
            <p className="mt-1 truncate text-[10px] leading-tight text-white/30" dir="ltr">
              {me.email}
            </p>
          </div>
        </div>
      </section>

      <BalancePair balances={balances} lang={lang} />

      <section>
        <h2 className="mb-1.5 text-[12px] font-black text-white/85">{ar ? 'تقدر تعمل إيه' : 'What you can do'}</h2>
        <ul className="divide-y divide-[#e3e9f0] overflow-hidden rounded-md bg-white text-[#12305e]">
          {[
            { href: '/v5/play', ar: `العب واحدة من الـ${V5_GAME_COUNT} لعبة`, en: `Play one of the ${V5_GAME_COUNT} games` },
            { href: '/v5/wallet', ar: 'شوف رصيدك وحركاته', en: 'See your balances and history' },
            { href: '/v5/activity', ar: 'تابع كل نشاطك', en: 'Follow all your activity' },
            { href: '/v5/about', ar: 'اعرف المنصة دي إيه', en: 'Learn what this place is' },
            { href: '/v5/terms', ar: 'اقرأ الشروط', en: 'Read the terms' }
          ].map((it) => (
            <li key={it.href}>
              <Link href={it.href} className="flex items-center justify-between px-3 py-2.5 text-[12px] font-bold text-[#12305e]">
                <span>{ar ? it.ar : it.en}</span>
                <span className="text-[#7eac2f]">‹</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="px-1 text-[10px] leading-relaxed text-white/45">
        {ar
          ? 'النقاط الترفيهية للعب بس، وملهاش قيمة نقدية ومبتتحولش لفلوس.'
          : 'Play points are for playing only: no cash value, and they never turn into money.'}
      </p>
    </div>
  );
}
