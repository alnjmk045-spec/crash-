'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { boardArt } from '@/lib/v5/art';

/**
 * Stages for the table games.
 *
 * The old boards printed the result: three numbers in boxes, two cards on grey
 * panels. These draw the game instead. Everything here is presentational: the
 * round is already settled on the server, these only decide how it lands.
 */

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

/** One die, drawn as pips on a real cube face. */
export function Die({ value, rolling, delay = 0, size = 'md' }: { value: number; rolling: boolean; delay?: number; size?: 'md' | 'lg' }) {
  const on = PIPS[value] ?? PIPS[1];
  return (
    <div
      className={cn(
        'relative grid grid-cols-3 grid-rows-3 gap-[3px] rounded-[16px] border border-black/40 bg-[linear-gradient(160deg,#fffdf4_0%,#efe7d2_45%,#c9bfa4_100%)] p-2.5 shadow-[0_18px_30px_-10px_rgba(0,0,0,.95),inset_0_2px_3px_rgba(255,255,255,.95),inset_0_-3px_6px_rgba(120,105,70,.45)]',
        size === 'lg' ? 'h-[86px] w-[86px]' : 'h-[62px] w-[62px]',
        rolling && 'animate-[dice-tumble_.42s_linear_infinite]'
      )}
      style={rolling ? { animationDelay: `${delay}ms` } : undefined}
      aria-label={String(value)}
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <span
          key={i}
          className={cn(
            'rounded-full transition-opacity',
            on.includes(i) ? 'bg-[radial-gradient(circle_at_35%_30%,#4a4a4a,#0a0a0a_70%)] opacity-100' : 'opacity-0'
          )}
        />
      ))}
    </div>
  );
}

/* ── Sic Bo ───────────────────────────────────────────────────────── */

export function SicBoStage({
  dice,
  rolling,
  total,
  won,
  label
}: {
  dice: number[];
  rolling: boolean;
  total: number | null;
  won: boolean | null;
  label?: string;
}) {
  const faces = dice.length ? dice : [1, 1, 1];
  const triple = faces[0] === faces[1] && faces[1] === faces[2] && dice.length > 0;
  return (
    <div
      className="relative flex min-h-[300px] flex-col justify-center overflow-hidden rounded-2xl border border-gold-500/30 bg-[#071009] bg-cover bg-center px-4 pb-4 pt-6"
      style={boardArt('sic-bo') ? { backgroundImage: `url(${boardArt('sic-bo')})` } : undefined}
    >
      {/* The render is the room; this scrim keeps the dice readable on it. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(0,0,0,.15),rgba(3,8,5,.82)_78%)]" />
      <div className="relative flex items-end justify-center gap-4 pb-3">
        {faces.map((d, i) => (
          <Die key={i} value={d} rolling={rolling} delay={i * 70} size="lg" />
        ))}
      </div>
      {/* dome */}
      <div
        className={cn(
          'pointer-events-none absolute left-1/2 top-3 h-[132px] w-[210px] -translate-x-1/2 rounded-t-[110px] border border-white/25 bg-[linear-gradient(150deg,rgba(255,255,255,.28),rgba(255,255,255,.04)_45%,rgba(255,255,255,.16))] shadow-[inset_0_0_30px_rgba(255,255,255,.18)] transition-all duration-700',
          rolling ? 'translate-y-0 opacity-100' : '-translate-y-[140%] opacity-0'
        )}
      >
        <span className="absolute left-6 top-4 h-10 w-5 rotate-[18deg] rounded-full bg-white/40 blur-[2px]" />
      </div>
      <div className="relative mt-1 flex items-center justify-center gap-2">
        <span className="rounded-full border border-gold-400/40 bg-black/50 px-3 py-1 text-[11px] font-bold text-gold-200">
          {total === null ? '—' : total}
        </span>
        {won !== null ? (
          <span
            className={cn(
              'rounded-full px-3 py-1 text-[11px] font-black',
              won ? 'bg-gold-400 text-black' : 'bg-white/10 text-white/50'
            )}
          >
            {triple ? 'ثلاثي' : label ?? (won ? 'كسبت' : 'خسارة')}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ── Keno ─────────────────────────────────────────────────────────── */

export function KenoCage({ drawing, balls }: { drawing: boolean; balls: number[] }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gold-500/25 bg-black/40 p-2">
      <div className="relative h-[68px] w-[68px] shrink-0">
        <div
          className={cn(
            'absolute inset-0 rounded-full border-2 border-gold-400/70 bg-[conic-gradient(from_0deg,rgba(233,201,104,.28),rgba(0,0,0,.6),rgba(233,201,104,.28))] shadow-[0_0_22px_rgba(212,175,55,.35)]',
            drawing && 'animate-[splash-spin_1.1s_linear_infinite]'
          )}
        >
          {[0, 45, 90, 135].map((a) => (
            <span
              key={a}
              className="absolute left-1/2 top-1/2 h-[2px] w-[58px] -translate-x-1/2 -translate-y-1/2 bg-gold-300/30"
              style={{ transform: `translate(-50%,-50%) rotate(${a}deg)` }}
            />
          ))}
          <span className="absolute inset-[26%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff6d0,#c9a233)]" />
        </div>
      </div>
      <div className="flex min-h-[44px] flex-1 items-center gap-1.5 overflow-x-auto">
        {balls.length === 0 ? (
          <span className="whitespace-nowrap text-[11px] text-white/40">الأرقام هتنزل هنا</span>
        ) : (
          balls.map((b, i) => (
            <span
              key={`${b}-${i}`}
              className="grid h-9 w-9 shrink-0 animate-[ball-in_.32s_ease-out] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff8dc,#e9c968_55%,#8a6f22)] text-[11px] font-black text-black shadow-[0_4px_10px_rgba(0,0,0,.6)]"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              {b}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

/* ── Baccarat ─────────────────────────────────────────────────────── */

export function BaccaratStage({
  player,
  banker,
  playerTotal,
  bankerTotal,
  winner,
  revealing,
  labels
}: {
  player: string[];
  banker: string[];
  playerTotal: number | null;
  bankerTotal: number | null;
  winner: string | null;
  revealing: boolean;
  labels: { player: string; banker: string; tie: string };
}) {
  const hand = (side: 'player' | 'banker') => {
    const cards = side === 'player' ? player : banker;
    const total = side === 'player' ? playerTotal : bankerTotal;
    const isWinner = winner === side;
    return (
      <div
        className={cn(
          'relative flex-1 rounded-2xl border p-2.5 backdrop-blur-[2px] transition duration-500',
          isWinner ? 'border-gold-400/80 bg-black/45 shadow-[0_0_28px_rgba(212,175,55,.35)]' : 'border-white/15 bg-black/55',
          winner && !isWinner && 'opacity-55'
        )}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold text-white/70">{labels[side]}</span>
          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-black', isWinner ? 'bg-gold-400 text-black' : 'bg-white/10 text-white/60')}>
            {total ?? '—'}
          </span>
        </div>
        <div className="flex min-h-[52px] items-center gap-1">
          {cards.length === 0 ? (
            <span className="text-[10px] text-white/25">—</span>
          ) : (
            cards.map((c, i) => (
              <span
                key={`${c}-${i}`}
                className={cn(
                  'grid h-[52px] w-[38px] place-items-center rounded-md border border-black/30 bg-[linear-gradient(160deg,#fffdf6,#e6dfcd)] text-[12px] font-black text-black shadow-[0_8px_16px_-8px_rgba(0,0,0,.9)]',
                  revealing ? 'animate-[card-in_.34s_ease-out]' : ''
                )}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                {c}
              </span>
            ))
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="relative flex min-h-[260px] flex-col justify-center overflow-hidden rounded-2xl border border-gold-500/30 bg-[#060d08] bg-cover bg-center p-3"
      style={boardArt('baccarat') ? { backgroundImage: `url(${boardArt('baccarat')})` } : undefined}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(0,0,0,.2),rgba(3,8,5,.8)_80%)]" />
      <div className="relative flex gap-2">
        {hand('player')}
        {hand('banker')}
      </div>
      {winner === 'tie' ? (
        <p className="mt-2 rounded-lg bg-gold-400/20 py-1 text-center text-[11px] font-black text-gold-200">{labels.tie}</p>
      ) : null}
    </div>
  );
}

/* ── Dice (roll over / under) ─────────────────────────────────────── */

export function DiceStage({
  roll,
  rolling,
  won,
  direction,
  target
}: {
  roll: number | null;
  rolling: boolean;
  won: boolean | null;
  direction: 'over' | 'under';
  target: number;
}) {
  // The die face is a reading of the roll, not the game: it exists so the board
  // has an object on it instead of a number floating in a box.
  const face = roll === null ? 1 : (Math.floor(roll) % 6) + 1;
  const face2 = roll === null ? 1 : (Math.floor(roll * 1.7) % 6) + 1;
  return (
    <div
      className="relative flex min-h-[280px] flex-col justify-center overflow-hidden rounded-2xl border border-gold-500/30 bg-[#060d08] bg-cover bg-center p-4"
      style={boardArt('dice') ? { backgroundImage: `url(${boardArt('dice')})` } : undefined}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(0,0,0,.25),rgba(3,8,5,.82)_80%)]" />
      <div className="relative flex items-center justify-center gap-5">
        <Die value={face} rolling={rolling} size="lg" />
        <Die value={face2} rolling={rolling} delay={90} size="lg" />
      </div>
      <p className="mt-3 text-center font-display text-4xl font-black tabular-nums text-white">
        {roll === null ? '—' : roll.toFixed(2)}
      </p>
      <div className="relative mx-auto mt-3 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-black/60">
        <div
          className={cn('absolute inset-y-0', direction === 'over' ? 'bg-jade-500/60' : 'bg-ruby-500/60')}
          style={direction === 'over' ? { left: `${target}%`, right: 0 } : { left: 0, width: `${target}%` }}
        />
        <div className="absolute inset-y-0 w-0.5 bg-gold-300" style={{ left: `${target}%` }} />
        {roll !== null ? (
          <div className="absolute -top-1 h-[18px] w-[3px] rounded bg-white shadow-[0_0_8px_rgba(255,255,255,.9)]" style={{ left: `${roll}%` }} />
        ) : null}
      </div>
      {won !== null ? (
        <p
          className={cn(
            'mx-auto mt-3 w-fit rounded-full px-3 py-1 text-[11px] font-black',
            won ? 'bg-gold-400 text-black' : 'bg-white/10 text-white/50'
          )}
        >
          {won ? 'كسبت' : 'خسارة'}
        </p>
      ) : null}
    </div>
  );
}
