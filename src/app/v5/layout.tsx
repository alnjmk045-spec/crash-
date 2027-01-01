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
      {/* v5.css paints the body near-black for the gold room with !important;
          on this surface the page colour has to win, or the rubber band at the
          top and bottom flashes black. */}
      <style>{`html,body{background:#1d4268!important}`}</style>
      <header className="sticky top-0 z-30 bg-[#1d4268] shadow-[0_1px_0_rgba(0,0,0,.35)]">
        <div className="mx-auto flex h-12 max-w-md items-center gap-1.5 px-2.5">
          <Link href="/v5" className="shrink-0 text-[14px] font-black tracking-tight text-white">
            FORTRESS
          </Link>
          {/* One row, always. The balance pill, the two icons and the green
              action have to share 390 with the wordmark, so the icons are 28px
              and nothing here is allowed to wrap. */}
          <div className="ms-auto flex shrink-0 items-center gap-1.5">
            <Link href="/v5" className="rounded-md border border-white/20 px-1.5 py-1 text-[10px] font-bold text-white/80">
              {ar ? 'AR' : 'EN'}
            </Link>
            <Link href="/v5/wallet" aria-label={ar ? 'المحفظة' : 'Wallet'} className="relative flex h-7 w-7 items-center justify-center rounded-md bg-[#276aa5] text-white">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 7h18v10H3V7Zm14 5h2" /></svg>
                          </Link>
            <Link href="/v5/earn" aria-label={ar ? 'الإشعارات' : 'Alerts'} className="relative flex h-7 w-7 items-center justify-center rounded-md bg-[#276aa5] text-white">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 9a6 6 0 1 1 12 0v6l2 2H4l2-2V9Z" /></svg>
                          </Link>
            {balances === null ? (
              <Link href="/login?next=/v5" className="rounded-md border border-white/25 px-2 py-1 text-[10px] font-bold text-white">
                {ar ? 'دخول' : 'Sign in'}
              </Link>
            ) : (
              <LiveHeaderBalances initial={balances} lang={lang} />
            )}
            <Link
              href="/v5/earn"
              className="shrink-0 rounded-md bg-[#7eac2f] px-2 py-1 text-[10px] font-black text-white active:bg-[#6d9726]"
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
        {/* The reference puts a breadcrumb and a search field in a 63px strip
            under the two header rows. */}
        <div className="bg-[#283858]">
          <div className="mx-auto flex h-[63px] max-w-md items-center gap-2 px-3">
            <span className="flex items-center gap-1 text-[11px] text-white/70">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="rtl:rotate-180"><path d="m9 5 7 7-7 7" /></svg>
              {ar ? 'الرئيسية' : 'Home'}
              <span className="text-white/40">/</span>
              <span className="text-white">{ar ? 'الألعاب' : 'Games'}</span>
            </span>
            <span className="ms-auto flex h-8 flex-1 items-center gap-2 rounded-md bg-white/10 px-2 text-[11px] text-white/60">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              {ar ? 'ابحث' : 'Search'}
            </span>
          </div>
        </div>
      </header>

      <main className={`mx-auto w-full max-w-md px-2 pt-2 ${bottomBar ? 'pb-24' : 'pb-6 pl-[64px]'}`}>{children}</main>

      {bottomBar ? <V5Nav lang={lang} /> : <V5Rail lang={lang} />}
    </div>
  );
}
