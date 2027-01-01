'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * The side rail.
 *
 * Kareem asked for the reference's own navigation shape on 1 Jan: a narrow
 * vertical strip of icons down the left edge, and no bar across the bottom.
 * The strip measures 56px on the reference; the icons are 20px in a 40px
 * button. The bottom bar stays behind NEXT_PUBLIC_V5_BOTTOM_BAR=1 so it can
 * come back in a single deploy if the rail does not feel right on a phone.
 */
const ITEMS = [
  { href: '/v5', ar: 'الرئيسية', en: 'Home', icon: 'M3 11 12 3l9 8v10H3V11Z' },
  { href: '/v5/play', ar: 'العب', en: 'Play', icon: 'M4 5h16v14H4V5Zm4 7h8' },
  { href: '/v5/wallet', ar: 'نقاطي', en: 'Points', icon: 'M3 7h18v10H3V7Zm14 5h2' },
  { href: '/v5/earn', ar: 'اكسب', en: 'Earn', icon: 'M12 3v18M5 10l7-7 7 7' },
  { href: '/v5/account', ar: 'حسابي', en: 'Account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0' }
];

export function V5Rail({ lang }: { lang: 'ar' | 'en' }) {
  const path = usePathname() ?? '';
  const ar = lang === 'ar';
  return (
    <nav
      aria-label={ar ? 'التنقل' : 'Navigation'}
      className="fixed bottom-0 left-0 top-[159px] z-20 flex w-14 flex-col items-center gap-1 border-e border-black/25 bg-[#1d4268] py-2"
    >
      {ITEMS.map((it) => {
        const active = it.href === '/v5' ? path === '/v5' : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-label={ar ? it.ar : it.en}
            className={`flex h-10 w-10 items-center justify-center rounded-md ${
              active ? 'bg-[#344674] text-[#a9d34a]' : 'text-white/60'
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d={it.icon} />
            </svg>
          </Link>
        );
      })}
    </nav>
  );
}
