'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * The mines board.
 *
 * It owns its own selection state and lives outside the page component on
 * purpose: a board declared inside the page is a new component identity on
 * every parent render, so React throws its state away as soon as it changes,
 * and the cells look dead. Here a tap stays a tap.
 */
export function MinesBoard({
  copy,
  busy,
  last,
  revealing,
  pendingOutcome,
  revealCount,
  play
}: {
  copy: { pickMines: string; picks: string; multiplier: string; play: string; playing: string };
  busy: boolean;
  last: { multiplier: number } | null;
  revealing: boolean;
  pendingOutcome: Record<string, unknown> | null;
  revealCount: number;
  play: (params: Record<string, unknown>, holdMs?: number) => Promise<unknown>;
}) {
  const [mineCount, setMineCount] = useState(3);
  const [tiles, setTiles] = useState<number[]>([]);

  // The server's shape for this game: `picks` are the tiles the player chose,
  // `minesAt` are where the mines were, and `hit` is the tile that ended it.
  const asNumbers = (v: unknown): number[] => (Array.isArray(v) ? (v as number[]) : []);
  const source =
    revealing && pendingOutcome
      ? pendingOutcome
      : ((last as unknown as { outcome?: Record<string, unknown> } | null)?.outcome ?? {});
  const picks = asNumbers(source.picks);
  const minesAt = asNumbers(source.minesAt);
  const hit = typeof source.hit === 'number' ? source.hit : undefined;

  // Turn the tiles over in the order they were picked, and the mine last.
  const order = [...picks, ...(hit === undefined ? [] : [hit])];
  const turned = revealing ? order.slice(0, revealCount) : order;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-white/50">{copy.pickMines}</span>
        {[1, 3, 5, 10, 24].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMineCount(m)}
            className={cn('bet-chip', mineCount === m && 'ring-1 ring-gold-300')}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="mx-auto grid w-full max-w-[280px] grid-cols-5 gap-2 sm:max-w-[360px]">
        {Array.from({ length: 25 }, (_, i) => {
          const picked = tiles.includes(i);
          const isMine = minesAt.includes(i) || hit === i;
          const shown = turned.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => setTiles((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
              className={cn(
                'grid aspect-square place-items-center rounded-xl border text-lg transition',
                picked ? 'border-gold-400/60 bg-gold-500/20 text-gold-200' : 'border-white/10 bg-black/40 text-white/30 hover:border-white/25',
                shown && isMine && 'border-ruby-500/60 bg-ruby-500/20 text-ruby-300',
                shown && !isMine && 'border-jade-500/50 bg-jade-500/15 text-jade-300'
              )}
              aria-label={`tile ${i + 1}`}
            >
              {shown ? (isMine ? '💥' : '💎') : picked ? '•' : ''}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-white/40">
        {copy.picks}: {tiles.length} · {copy.multiplier}: {revealing ? '…' : (last?.multiplier ?? '—')}×
      </p>

      <button
        type="button"
        disabled={busy || tiles.length === 0}
        onClick={() => {
          const picks = tiles;
          setTiles([]);
          void play({ mines: mineCount, picks }, -1);
        }}
        className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
      >
        {busy ? copy.playing : copy.play}
      </button>
    </div>
  );
}
