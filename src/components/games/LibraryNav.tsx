import Link from 'next/link';
import { ARCADE_GAMES_ENABLED } from '@/lib/feature-flags';

const LINKS = [
  { href: '/games', label: 'كل الألعاب' },
  ...(ARCADE_GAMES_ENABLED ? [{ href: '/games/arcade', label: 'أركيد' }] : []),
  { href: '/games/new', label: 'جديد' },
  { href: '/games/favorites', label: 'المفضلة' },
  { href: '/games/recent', label: 'آخر ما لعبت' },
  { href: '/games/tournaments', label: 'بطولات' },
  { href: '/games/challenges', label: 'تحديات' },
  { href: '/games/history', label: 'نتائجي' }
];

export function LibraryNav({ active }: { active: string }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="مكتبة الألعاب">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-full border px-3 py-1 text-xs ${l.href === active ? 'border-gold-500/60 text-gold-300' : 'border-white/15 text-white/60 hover:text-gold-300'}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
