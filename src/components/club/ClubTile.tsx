import { CLUB_GAMES } from '@/lib/club/catalog';
import { clubTile } from '@/lib/club/art';

/**
 * One club lobby tile. The artwork is the game's own tile at the two widths the
 * card renders; the alt text is the game's Arabic (or English) name and
 * tagline, so the card still says what it is when the image does not load.
 */
export function ClubTile({ slug, lang }: { slug: string; lang: 'ar' | 'en' }) {
  const art = clubTile(slug);
  if (!art) return null;
  const game = CLUB_GAMES.find((g) => g.slug === slug);
  const alt = game ? (lang === 'ar' ? `${game.titleAr} — ${game.taglineAr}` : `${game.titleEn} — ${game.taglineEn}`) : '';
  return (
    <img
      className="club-card-img"
      src={art.src800}
      srcSet={`${art.src400} 400w, ${art.src800} 800w`}
      sizes="(max-width: 520px) 92vw, (max-width: 900px) 46vw, 300px"
      width={800}
      height={800}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  );
}
