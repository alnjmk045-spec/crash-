import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { memberBalances, POINTS, PLAY } from '@/lib/v5/balance';
import { points } from '@/lib/format/money';
import { V5Nav } from '@/components/v5/Nav';
import { LiveHeaderBalances } from '@/components/v5/LiveHeaderBalances';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Layout({ children }: { children: React.ReactNode }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const balances = me ? await memberBalances(me.id) : null;

  return (
    <div dir={ar ? 'rtl' : 'ltr'} className="min-h-[100dvh] bg-[#05060a] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05060a]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-2.5">
          <Link href="/v5" className="shrink-0 font-display text-base font-black tracking-tight">
            FORTRESS
          </Link>
          {balances === null ? (
            <Link href="/login?next=/v5" className="rounded-xl border border-gold-400/40 px-3 py-1.5 text-xs font-bold text-gold-200">
              {ar ? 'دخول' : 'Sign in'}
            </Link>
          ) : (
            <LiveHeaderBalances initial={balances} lang={lang} />
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-4">{children}</main>

      <V5Nav lang={lang} />
    </div>
  );
}
