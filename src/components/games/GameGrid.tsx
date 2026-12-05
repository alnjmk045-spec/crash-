import Link from 'next/link';
import type { LibraryGame } from '@/lib/games/library';
import { FavoriteButton } from '@/components/games/FavoriteButton';

export function GameGrid({
  games,
  favourites,
  signedIn,
  empty
}: {
  games: LibraryGame[];
  favourites: Set<string>;
  signedIn: boolean;
  empty: string;
}) {
  if (games.length === 0) return <p className="muted text-sm">{empty}</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {games.map((g) => (
        <div key={g.slug} className="panel flex items-start gap-3 p-4">
          <span className="text-3xl">{g.icon}</span>
          <div className="min-w-0 flex-1">
            <Link href={g.href} className="font-display font-bold text-white hover:text-gold-200">
              {g.titleAr}
            </Link>
            {g.isNew && <span className="chip-gold ms-2 text-[10px]">جديد</span>}
            <p className="mt-1 line-clamp-2 text-xs text-white/50">{g.description}</p>
            <p className="mt-2 text-[11px] text-gold-300">
              {g.unit === 'CASINO' ? 'رصيد الكازينو' : `+${g.pointsReward} ★`}
              {g.unit !== 'CASINO' && (
                <Link href={`/games/${g.slug}/details`} className="ms-3 text-white/50 hover:text-gold-300">تفاصيل</Link>
              )}
            </p>
          </div>
          <FavoriteButton slug={g.slug} initial={favourites.has(g.slug)} signedIn={signedIn} />
        </div>
      ))}
    </div>
  );
}
