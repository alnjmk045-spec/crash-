'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/v5', ar: 'الرئيسية', en: 'Home', icon: 'M3 11 12 3l9 8v10H3V11Z' },
  { href: '/v5/play', ar: 'العب', en: 'Play', icon: 'M4 5h16v14H4V5Zm4 7h8' },
  { href: '/v5/wallet', ar: 'نقاطي', en: 'Points', icon: 'M3 7h18v10H3V7Zm14 5h2' },
  { href: '/v5/account', ar: 'حسابي', en: 'Account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0' }
];

export function V5Nav({ lang }: { lang: 'ar' | 'en' }) {
  const path = usePathname() ?? '';
  const ar = lang === 'ar';
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#07080d]/95 backdrop-blur-xl">
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2 pb-[env(safe-area-inset-bottom)]">
        {ITEMS.map((it) => {
          const active = it.href === '/v5' ? path === '/v5' : path.startsWith(it.href);
          return (
            <li key={it.href} className="flex-1">
              <Link
                href={it.href}
                className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold ${
                  active ? 'text-gold-300' : 'text-white/45'
                }`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d={it.icon} />
                </svg>
                {ar ? it.ar : it.en}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
