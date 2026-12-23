import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * The rendered-3D lobby language.
 *
 * Every surface here stands on something: a real 3D object render (WebP with
 * alpha, 15–56 KB) over a lit floor, on a tile with a bevelled edge and a cast
 * shadow. The assets are pre-rendered, so a phone downloads a picture, not a
 * 3D engine.
 */

const OBJ = {
  crown: '/3d/obj-crown.webp',
  coins: '/3d/obj-coins.webp',
  dice: '/3d/obj-dice.webp',
  cards: '/3d/obj-cards.webp',
  chips: '/3d/obj-chips.webp',
  bar: '/3d/obj-bar.webp',
  trophy: '/3d/obj-trophy.webp'
} as const;

/** One object per game family, so the lobby reads as objects, not icons. */
export function objForGame(type: string): string {
  if (type.startsWith('CASINO_')) return OBJ.dice;
  switch (type) {
    case 'QUIZ':
    case 'TRIVIA':
      return OBJ.cards;
    case 'MEMORY':
    case 'PUZZLE':
      return OBJ.trophy;
    case 'REACTION':
    case 'ARCADE':
      return OBJ.chips;
    case 'DAILY_CHALLENGE':
      return OBJ.crown;
    default:
      return OBJ.coins;
  }
}

export function LobbyStage({ className = '', src = '/3d/hero-lobby2.webp' }: { className?: string; src?: string }) {
  return (
    <div className={`d3-stage ${className}`} aria-hidden>
      <span className="d3-stage__spot" />
      <img
        className="d3-stage__img"
        src={src}
        alt=""
        width={760}
        height={760}
        loading="eager"
        decoding="async"
      />
      <span className="d3-stage__floor" />
      <span className="d3-stage__edge" />
    </div>
  );
}

export function ObjTile({
  href,
  title,
  note,
  obj,
  icon,
  className = ''
}: {
  href: string;
  title: string;
  note: string;
  obj: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={`d3-tile group block h-full ${className}`}>
      <img className="d3-tile__obj" src={obj} alt="" width={360} height={360} loading="lazy" decoding="async" />
      {icon && <span className="d3-tile__icon">{icon}</span>}
      <span className="d3-tile__body">
        <span className="d3-tile__label">{title}</span>
        <span className="d3-tile__pill">{note}</span>
      </span>
    </Link>
  );
}
