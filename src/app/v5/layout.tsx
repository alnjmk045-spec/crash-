import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { memberBalances } from '@/lib/v5/balance';
import { V5Nav } from '@/components/v5/Nav';
import { V5Rail } from '@/components/v5/Rail';
import { LiveHeaderBalances } from '@/components/v5/LiveHeaderBalances';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * The shell.
 *
 * Kareem asked on 31 Dec for the platform to carry the shape he uses every day:
 * a deep blue bar with the balances and the way to earn points, a second bar of
 * categories under it, and a dark navy page. Colours are taken from the
 * reference he pointed at; nothing of its brand is used here.
 */
const CATS = [
  { href: '/v5/play', ar: 'الألعاب', en: 'Games', key: 'games' },
  { href: '/v5/play#tables', ar: 'كازينو', en: 'Casino', key: 'casino' },
  { href: '/v5/play#new', ar: 'وصل حديثًا', en: 'New', key: 'new' },
  { href: '/v5/wallet', ar: 'نقاطي', en: 'Points', key: 'points' },
  { href: '/v5/account', ar: 'حسابي', en: 'Account', key: 'account' }
];

export default async function V5Layout({ children }: { children: React.ReactNode }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const balances = me ? await memberBalances(me.id) : null;

  // The rail is the default; the bottom bar comes back with one env var.
  const bottomBar = process.env.NEXT_PUBLIC_V5_BOTTOM_BAR === '1';

  return (
    <div dir={ar ? 'rtl' : 'ltr'} className="min-h-[100dvh] overflow-x-hidden bg-[#1d4268] text-white">
      {/* The page colour has to reach the browser chrome too, or the rubber band
          at the top and bottom flashes black. */}
      <style>{`html,body{background:#1d4268}`}</style>
      <header className="sticky top-0 z-30 bg-[#1d4268] shadow-[0_1px_0_rgba(0,0,0,.35)]">
        <div className="mx-auto flex h-12 max-w-md items-center gap-2 px-3">
          <Link href="/v5" className="shrink-0 text-[15px] font-black tracking-tight text-white">
            FORTRESS
          </Link>
          <div className="ms-auto flex items-center gap-2">
            {balances === null ? (
              <Link href="/login?next=/v5" className="rounded-md border border-white/25 px-3 py-1.5 text-[11px] font-bold text-white">
                {ar ? 'دخول' : 'Sign in'}
              </Link>
            ) : (
              <LiveHeaderBalances initial={balances} lang={lang} />
            )}
            <Link
              href="/v5/earn"
              className="rounded-md bg-[#7eac2f] px-3 py-1.5 text-[11px] font-black text-white active:bg-[#6d9726]"
            >
              {ar ? 'اكسب نقاط' : 'Get points'}
            </Link>
          </div>
        </div>

        <nav className="bg-[#205583]">
          <ul className="mx-auto flex h-12 max-w-md items-center gap-4 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {CATS.map((c) => (
              <li key={c.key} className="shrink-0">
                <Link href={c.href} className="flex items-center gap-1 text-[11px] font-bold text-white/95">
                  {ar ? c.ar : c.en}
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-white/55">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className={`mx-auto w-full max-w-md px-2 pt-2 ${bottomBar ? 'pb-24' : 'pb-6 pl-[64px]'}`}>{children}</main>

      {bottomBar ? <V5Nav lang={lang} /> : <V5Rail lang={lang} />}
    </div>
  );
}
