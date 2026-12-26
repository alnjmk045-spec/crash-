'use client';

import { cn } from '@/lib/utils';

/**
 * The lucky wheel.
 *
 * It lives in its own file for the same reason the mines board does: a board
 * declared inside the page is a new component identity on every parent render,
 * so the DOM node is thrown away and rebuilt the moment the round starts. A
 * rebuilt node arrives already at its final angle, the browser never sees a
 * change to animate, and the wheel snaps instead of spinning.
 */
export const WHEEL_SEGMENTS = [
  0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 5, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 10,
  0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 20, 0, 1.5, 0, 2, 0, 50
];

export function WheelBoard({
  copy,
  busy,
  anim,
  spinning,
  revealing,
  pendingOutcome,
  outcome,
  last,
  onSpin
}: {
  copy: { spin: string; playing: string };
  busy: boolean;
  anim: boolean;
  spinning: boolean;
  revealing: boolean;
  pendingOutcome: Record<string, unknown> | null;
  outcome: Record<string, unknown>;
  last: { multiplier: number } | null;
  onSpin: () => void;
}) {
  // While the round is revealing, the drawn segment is already in the
  // pending outcome, so the wheel can turn from the moment the bet is placed
  // and the result panel only appears once it has stopped.
  const wheel = (revealing && pendingOutcome ? pendingOutcome : outcome) as Record<string, unknown>;
  const index = Number(wheel.index ?? 0);

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-square w-full max-w-[min(62vw,380px)]">
        <div
          className={cn(
            // The transition is always on the element: applied in the same
            // render as a new angle, the browser snaps instead of animating.
            'h-full w-full rounded-full border-4 border-gold/40 transition-transform duration-[2200ms] ease-out'
          )}
          style={{
            transform:
              anim && (revealing || last) ? `rotate(${(index * 360) / WHEEL_SEGMENTS.length + 720}deg)` : 'rotate(0deg)',
            background: `conic-gradient(${WHEEL_SEGMENTS.map((v, i) => {
              const a = (i / WHEEL_SEGMENTS.length) * 100;
              const b = ((i + 1) / WHEEL_SEGMENTS.length) * 100;
              const color = v === 0 ? '#2a2a2a' : v >= 20 ? '#D4AF37' : v >= 5 ? '#c98a4b' : '#3f3620';
              return `${color} ${a}% ${b}%`;
            }).join(',')})`
          }}
        >
          <div className="absolute inset-[38%] grid place-items-center rounded-full bg-black text-center">
            <span className="text-lg font-black text-gold">{revealing ? '…' : last ? `${last.multiplier}×` : '◈'}</span>
          </div>
        </div>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={onSpin}
        className="w-full rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
      >
        {busy ? copy.playing : copy.spin}
      </button>
    </div>
  );
}
