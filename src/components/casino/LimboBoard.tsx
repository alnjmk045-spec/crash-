'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

type PlayRes = {
  betId: string;
  bet: number;
  payout: number;
  multiplier: number;
  balance: number;
  outcome: Record<string, unknown>;
  detailAr: string;
  detailEn: string;
};

const HOLD_MS = 1700;

/**
 * Limbo: one multiplier, one bar. The number climbs while the round runs and
 * only settles when it stops, so the result is never on screen before the run.
 */
export function LimboBoard({
  busy,
  last,
  play,
  lang
}: {
  busy: boolean;
  last: PlayRes | null;
  play: (params: Record<string, unknown>, holdMs?: number) => Promise<PlayRes | null>;
  lang: 'ar' | 'en';
}) {
  const ar = lang === 'ar';
  const [target, setTarget] = useState(2);
  const [climb, setClimb] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const raf = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (raf.current) window.cancelAnimationFrame(raf.current);
    };
  }, []);

  const outcome = (last?.outcome ?? {}) as { result?: number; target?: number };

  async function run() {
    if (busy) return;
    setSettled(false);
    setClimb(1);
    const started = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - started) / HOLD_MS);
      // Climbs fast then eases, and never shows the answer early.
      setClimb(1 + Math.pow(p, 2.2) * Math.max(0.5, target - 1));
      if (p < 1) raf.current = window.requestAnimationFrame(tick);
    };
    raf.current = window.requestAnimationFrame(tick);
    const r = await play({ target }, HOLD_MS);
    if (raf.current) window.cancelAnimationFrame(raf.current);
    setClimb(null);
    setSettled(Boolean(r));
  }

  const shown = climb !== null ? climb : settled ? (outcome.result ?? 1) : 1;
  const won = settled && last ? last.payout > last.bet : false;

  return (
    <div>
      <div
        className={cn(
          'rounded-3xl border p-6 text-center transition',
          climb !== null
            ? 'border-gold-400/30 bg-gradient-to-b from-gold-500/10 to-transparent'
            : won
              ? 'border-jade-400/40 bg-jade-500/10'
              : settled
                ? 'border-ruby-500/40 bg-ruby-500/10'
                : 'border-white/10 bg-black/30'
        )}
      >
        <p className="text-[11px] uppercase tracking-widest text-white/45">{ar ? 'المضاعف' : 'Multiplier'}</p>
        <p
          className={cn(
            'mt-2 font-display text-6xl font-black tabular-nums',
            climb !== null ? 'text-white' : won ? 'text-jade-300' : settled ? 'text-ruby-300' : 'text-white/70'
          )}
        >
          {shown.toFixed(2)}×
        </p>
        {settled && (
          <p className="mt-2 text-sm font-bold text-white/70">
            {won ? (ar ? `وصل الحد ${target.toFixed(2)}×` : `Reached ${target.toFixed(2)}x`) : ar ? `تحت الحد ${target.toFixed(2)}×` : `Under ${target.toFixed(2)}x`}
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="text-[11px] text-white/45">{ar ? 'الحد الأدنى' : 'Target'}</label>
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => setTarget((t) => Math.max(1.01, Math.round((t - 0.5) * 100) / 100))}
            className="grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10"
          >
            −
          </button>
          <input
            type="number"
            step="0.01"
            min={1.01}
            max={100}
            value={target}
            disabled={busy}
            onChange={(e) => setTarget(Math.min(100, Math.max(1.01, Number(e.target.value) || 1.01)))}
            className="w-16 bg-transparent text-center text-sm font-bold tabular-nums text-white outline-none"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => setTarget((t) => Math.min(100, Math.round((t + 0.5) * 100) / 100))}
            className="grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10"
          >
            +
          </button>
        </div>
        {[1.5, 2, 5, 10].map((v) => (
          <button
            key={v}
            type="button"
            disabled={busy}
            onClick={() => setTarget(v)}
            className={cn('bet-chip', target === v && 'ring-1 ring-gold-300')}
          >
            {v}×
          </button>
        ))}
      </div>

      <button onClick={run} disabled={busy} className="btn-gold mt-3 w-full">
        {climb !== null ? (ar ? 'بيطير…' : 'Running…') : `${ar ? 'العب' : 'Play'} · ${target.toFixed(2)}×`}
      </button>

      <p className="mt-3 pb-1 text-[10px] leading-relaxed text-white/35">
        {ar
          ? 'المضاعف لازم يوصل للحد اللي اخترته أو يعديه. كل ما الحد أعلى، الفرصة أقل. الشرائح ترفيهية بلا قيمة نقدية.'
          : 'The multiplier has to reach your bar or pass it. A higher bar is a smaller chance. Entertainment chips, no cash value.'}
      </p>
    </div>
  );
}
