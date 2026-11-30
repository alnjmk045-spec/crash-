'use client';

import type { CatalogGame } from '@/lib/casinoCatalog';

/**
 * Procedural premium artwork for a catalogue game.
 *
 * Every title gets a unique black-and-gold composition derived from its own
 * gradient colours, emoji symbol and category — no external image requests, so
 * the 100+ tile lobby stays instant even on slow connections.
 */
export default function GameArt({
  game,
  className = ''
}: {
  game: CatalogGame;
  className?: string;
}) {
  const seed = hash(game.slug);
  const angle = 120 + (seed % 90);
  const orbs = buildOrbs(seed, game.c1, game.c2);

  return (
    <div
      className={`game-art ${className}`}
      style={{
        backgroundImage: `radial-gradient(120% 90% at 20% 0%, ${game.c1}55 0%, transparent 55%),
          radial-gradient(100% 80% at 85% 100%, ${game.c2}66 0%, transparent 60%),
          linear-gradient(${angle}deg, #0a0a0c 0%, #121014 48%, #08080a 100%)`
      }}
    >
      <div className="game-art__ring" style={{ borderColor: `${game.c1}33` }} />
      <div className="game-art__ring game-art__ring--sm" style={{ borderColor: `${game.c2}44` }} />

      {orbs.map((o, i) => (
        <span
          key={i}
          className="game-art__orb"
          style={{
            left: `${o.x}%`,
            top: `${o.y}%`,
            width: o.s,
            height: o.s,
            background: `radial-gradient(circle at 35% 30%, ${o.c}dd, ${o.c}00 72%)`
          }}
        />
      ))}

      <div className="game-art__emblem">
        <span className="game-art__symbol" aria-hidden>
          {game.symbol}
        </span>
      </div>

      <div className="game-art__sheen" />

      {game.badge ? (
        <span className={`game-art__badge game-art__badge--${game.badge}`}>
          {game.badge === 'new'
            ? 'جديد'
            : game.badge === 'hot'
              ? '🔥 رائج'
              : game.badge === 'exclusive'
                ? 'حصري'
                : 'الأعلى'}
        </span>
      ) : null}
    </div>
  );
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildOrbs(seed: number, c1: string, c2: string) {
  const count = 4 + (seed % 3);
  const out: { x: number; y: number; s: number; c: string }[] = [];
  for (let i = 0; i < count; i++) {
    const n = (seed >> (i * 5)) & 0xffff;
    out.push({
      x: 8 + (n % 84),
      y: 8 + ((n >> 4) % 80),
      s: 26 + ((n >> 2) % 58),
      c: i % 2 === 0 ? c1 : c2
    });
  }
  return out;
}
