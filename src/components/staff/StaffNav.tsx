'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import type { StaffNavItem } from '@/lib/staff/registry';

/**
 * Staff workspace navigation. A horizontal rail on phones, an inline row from
 * md up. Active state uses aria-current so the styling and the accessibility
 * tree agree, and it matches on the exact path (not a prefix) for /staff so
 * the dashboard is not lit up while you are on /staff/attendance.
 */
export function StaffNav({ items, lang }: { items: StaffNavItem[]; lang: 'ar' | 'en' }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/staff' ? pathname === '/staff' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label={lang === 'ar' ? 'مساحة عمل الموظفين' : 'Staff workspace'}
      className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1"
    >
      {items.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] font-semibold transition',
              active
                ? 'border-gold-500/50 bg-gold-500/[0.14] text-gold-100 shadow-[0_0_24px_-14px_rgba(212,175,55,0.9)]'
                : 'border-white/10 bg-white/[0.02] text-white/60 hover:border-gold-500/30 hover:text-gold-200'
            )}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={item.icon} />
            </svg>
            {lang === 'ar' ? item.ar : item.en}
          </Link>
        );
      })}
    </nav>
  );
}
