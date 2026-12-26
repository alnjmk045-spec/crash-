import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { memberBalance, BALANCE_GLYPH, BALANCE_NAME } from '@/lib/v5/balance';
import { points } from '@/lib/format/money';
import { V5Nav } from '@/components/v5/Nav';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function V5Layout({ children }: { children: React.ReactNode }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const balance = me ? await memberBalance(me.id) : null;

  return (
    <div dir={ar ? 'rtl' : 'ltr'} className="min-h-[100dvh] bg-[#05060a] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05060a]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <Link href="/v5" className="font-display text-lg font-black tracking-tight">
            FORTRESS
          </Link>
          {balance === null ? (
            <Link href="/login?next=/v5" className="rounded-xl border border-gold-400/40 px-3 py-1.5 text-xs font-bold text-gold-200">
              {ar ? 'دخول' : 'Sign in'}
            </Link>
          ) : (
            <div className="text-end">
              <p className="text-[10px] leading-none text-white/40">{ar ? BALANCE_NAME.ar : BALANCE_NAME.en}</p>
              <p className="mt-1 text-base font-black tabular-nums leading-none text-gold-300">
                {points(balance, lang)} {BALANCE_GLYPH}
              </p>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-4">{children}</main>

      <V5Nav lang={lang} />
    </div>
  );
}
