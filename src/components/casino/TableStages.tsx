'use client';


import { cn } from '@/lib/utils';
import { boardArt } from '@/lib/v5/art';

/**
 * Stages for the table games.
 *
 * The old boards printed the result: three numbers in boxes, two cards on grey
 * panels. These draw the game instead. Everything here is presentational: the
 * round is already settled on the server, these only decide how it lands.
 */

/**
 * One die.
 *
 * The face is a rendered die face, flat on, so the pip count is exactly the
 * number that was rolled. A drawn pip grid next to photographed felt read as a
 * different material in the same frame; a render with a contact shadow does not.
 */
export function Die({ value, rolling, delay = 0, size = 'md' }: { value: number; rolling: boolean; delay?: number; size?: 'md' | 'lg' }) {
  const face = Math.min(6, Math.max(1, Math.round(value) || 1));
  return (
    <div
      className={cn(
        'relative',
        size === 'lg' ? 'h-[78px] w-[78px]' : 'h-[58px] w-[58px]',
        rolling && 'animate-[dice-tumble_.42s_linear_infinite]'
      )}
      style={{
        animationDelay: rolling ? `${delay}ms` : undefined,
        transform: 'perspective(420px) rotateX(14deg) rotateY(-9deg)',
        filter: 'drop-shadow(0 12px 14px rgba(0,0,0,.7))'
      }}
      aria-label={String(face)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/gen/face-${face}.png`} alt="" className="h-full w-full object-contain" />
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
      className="relative flex min-h-[228px] flex-col justify-center overflow-hidden rounded-2xl border border-gold-500/30 bg-[#071009] bg-cover bg-center px-4 pb-4 pt-6 sm:min-h-[300px]"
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
                className={cn('relative grid h-[58px] w-[42px] place-items-center', revealing ? 'animate-[card-in_.34s_ease-out]' : '')}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/art/gen/obj-card-face.png"
                  alt=""
                  className="absolute inset-0 h-full w-full object-fill drop-shadow-[0_8px_14px_rgba(0,0,0,.85)]"
                />
                <span className="relative text-[13px] font-black leading-none text-[#1a1206]">{c}</span>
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
  dice,
  roll,
  rolling,
  won,
  direction,
  target,
  multiplier
}: {
  dice: number[];
  roll: number | null;
  rolling: boolean;
  won: boolean | null;
  direction: 'over' | 'under';
  target: number;
  multiplier: number | null;
}) {
  // The two faces ARE the roll: the big number is their sum, and the bar under
  // it is the same sum on a 2-12 scale with the target marked. Nothing on this
  // board shows a number the dice do not.
  const span = 10; // 2..12
  const pos = roll === null ? null : ((roll - 2) / span) * 100;
  const targetPos = ((target - 2) / span) * 100;
  return (
    <div
      className="relative flex min-h-[260px] flex-col justify-center overflow-hidden rounded-2xl border border-gold-500/30 bg-[#060d08] bg-cover bg-center p-4"
      style={boardArt('dice') ? { backgroundImage: `url(${boardArt('dice')})` } : undefined}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(0,0,0,.25),rgba(3,8,5,.82)_80%)]" />
      <div className="relative flex items-center justify-center gap-6">
        <Die value={dice[0] ?? 1} rolling={rolling} size="lg" />
        <Die value={dice[1] ?? 1} rolling={rolling} delay={90} size="lg" />
      </div>
      <p className="relative mt-3 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300/70">
        مجموع الزهر
      </p>
      <p className="relative text-center font-display text-5xl font-black tabular-nums text-white">
        {roll === null ? '—' : roll}
      </p>
      <p className="relative mt-1 text-center text-[12px] font-bold text-white/55">
        {won === null
          ? `${direction === 'over' ? 'أكبر من' : 'أقل من'} ${target}`
          : won
            ? `المضاعف ×${(multiplier ?? 0).toFixed(2)}`
            : `المضاعف ×${(multiplier ?? 0).toFixed(2)} — خسارة`}
      </p>
      <div className="relative mx-auto mt-3 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-black/60">
        <div
          className={cn('absolute inset-y-0', direction === 'over' ? 'bg-jade-500/60' : 'bg-ruby-500/60')}
          style={direction === 'over' ? { left: `${targetPos}%`, right: 0 } : { left: 0, width: `${targetPos}%` }}
        />
        <div className="absolute inset-y-0 w-0.5 bg-gold-300" style={{ left: `${targetPos}%` }} />
        {pos !== null ? (
          <div className="absolute -top-1 h-[18px] w-[3px] rounded bg-white shadow-[0_0_8px_rgba(255,255,255,.9)]" style={{ left: `${pos}%` }} />
        ) : null}
      </div>
      {won !== null ? (
        <p
          className={cn(
            'relative mx-auto mt-3 w-fit rounded-full px-3 py-1 text-[11px] font-black',
            won ? 'bg-gold-400 text-black' : 'bg-white/10 text-white/50'
          )}
        >
          {won ? 'كسبت' : 'خسارة'}
        </p>
      ) : null}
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
                className={cn('relative grid h-[58px] w-[42px] place-items-center', revealing ? 'animate-[card-in_.34s_ease-out]' : '')}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/art/gen/obj-card-face.png"
                  alt=""
                  className="absolute inset-0 h-full w-full object-fill drop-shadow-[0_8px_14px_rgba(0,0,0,.85)]"
                />
                <span className="relative text-[13px] font-black leading-none text-[#1a1206]">{c}</span>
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
  target,
  multiplier
}: {
  roll: number | null;
  rolling: boolean;
  won: boolean | null;
  direction: 'over' | 'under';
  target: number;
  multiplier: number | null;
}) {
  // The roll IS the number here (0-100, two decimals), so the board names it and
  // names the payout beside it. Two dice used to sit above this number as
  // decoration, and they contradicted it: a player read 1 and 4 above a roll of
  // 21.73 and could not tell which was his result. A 0-100 roll cannot be shown
  // by two dice, so the dice are gone from this board and the number carries a
  // label instead.
  return (
    <div
      className="relative flex min-h-[240px] flex-col justify-center overflow-hidden rounded-2xl border border-gold-500/30 bg-[#060d08] bg-cover bg-center p-4"
      style={boardArt('dice') ? { backgroundImage: `url(${boardArt('dice')})` } : undefined}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(0,0,0,.25),rgba(3,8,5,.82)_80%)]" />
      <p className="relative text-center text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300/70">
        الرقم اللي طلع
      </p>
      <p className="relative mt-1 text-center font-display text-5xl font-black tabular-nums text-white">
        {roll === null ? '—' : roll.toFixed(2)}
      </p>
      <p className="relative mt-1 text-center text-[12px] font-bold text-white/55">
        {won === null
          ? `${direction === 'over' ? 'أكبر من' : 'أقل من'} ${target}`
          : won
            ? `المضاعف ×${(multiplier ?? 0).toFixed(2)}`
            : `المضاعف ×${(multiplier ?? 0).toFixed(2)} — خسارة`}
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
            'relative mx-auto mt-3 w-fit rounded-full px-3 py-1 text-[11px] font-black',
            won ? 'bg-gold-400 text-black' : 'bg-white/10 text-white/50'
          )}
        >
          {won ? 'كسبت' : 'خسارة'}
        </p>
      ) : null}
    </div>
  );
}
