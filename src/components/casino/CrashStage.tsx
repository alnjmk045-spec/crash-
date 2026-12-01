'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sfx';

export type CrashRun = { key: number; crashPoint: number; target: number };

const W = 420;
const H = 220;
const MAX_VIEW = 60; // highest multiplier the chart scale will stretch to

/**
 * Crash chart. The server has already settled the round, so the curve climbs
 * toward the settled outcome: it stops at the cash-out target on a win, or
 * explodes at the crash point on a loss.
 */
export default function CrashStage({ run }: { run: CrashRun | null }) {
  const [mult, setMult] = useState(1);
  const [phase, setPhase] = useState<'idle' | 'climb' | 'cashed' | 'crashed'>('idle');
  const [points, setPoints] = useState<[number, number][]>([[0, 1]]);
  const raf = useRef(0);
  const lastTick = useRef(0);

  useEffect(() => {
    cancelAnimationFrame(raf.current);
    if (!run) {
      setPhase('idle');
      setMult(1);
      setPoints([[0, 1]]);
      return;
    }
    const won = run.crashPoint >= run.target;
    const end = won ? run.target : run.crashPoint;
    const rate = 0.32; // multiplier grows as e^(rate * t)
    const duration = Math.min(8, Math.max(1.2, Math.log(Math.max(1.01, end)) / rate));
    const k = Math.log(Math.max(1.01, end)) / duration;
    const t0 = performance.now();
    setPhase('climb');
    const pts: [number, number][] = [[0, 1]];

    const frame = (now: number) => {
      const t = Math.min(duration, (now - t0) / 1000);
      const m = Math.exp(k * t);
      pts.push([t / duration, m]);
      setMult(m);
      setPoints([...pts]);
      if (now - lastTick.current > 110) {
        lastTick.current = now;
        sfx.climb(m);
      }
      if (t < duration) {
        raf.current = requestAnimationFrame(frame);
      } else {
        setMult(end);
        if (won) {
          setPhase('cashed');
          sfx.win(Math.min(50, end));
        } else {
          setPhase('crashed');
          sfx.boom();
        }
      }
    };
    raf.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf.current);
  }, [run]);

  const endMult = run ? (run.crashPoint >= run.target ? run.target : run.crashPoint) : 2;
  const top = Math.max(2, Math.min(MAX_VIEW, endMult * 1.3));
  const x = (f: number) => 14 + f * (W - 70);
  const y = (m: number) => H - 18 - (Math.min(m, top) - 1) / (top - 1) * (H - 50);
  const d = points.map(([f, m], i) => `${i ? 'L' : 'M'}${x(f).toFixed(1)},${y(m).toFixed(1)}`).join(' ');
  const tip = points[points.length - 1];
  const tx = x(tip[0]);
  const ty = y(tip[1]);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-sapphire-400/25 bg-gradient-to-b from-[#0a1230] via-[#0b1026] to-black p-4">
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1.5px 1.5px at 50% 60%, #9bd, transparent), radial-gradient(1px 1px at 85% 70%, #fff, transparent)' }} />
      <p className="relative text-[11px] uppercase tracking-widest text-sapphire-200/70">Multiplier</p>
      <p
        className={cn(
          'relative font-display text-6xl font-black tabular-nums transition-colors',
          phase === 'cashed' ? 'text-jade-300' : phase === 'crashed' ? 'text-ruby-400' : 'text-white'
        )}
      >
        {mult.toFixed(2)}×
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="relative mt-2 w-full overflow-visible">
        <defs>
          <linearGradient id="cs-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={14} x2={W - 26} y1={H - 18 - g * (H - 40)} y2={H - 18 - g * (H - 40)} stroke="#ffffff" strokeOpacity="0.07" />
        ))}
        {d && points.length > 1 && (
          <>
            <path d={`${d} L${tx.toFixed(1)},${H - 18} L${x(0)},${H - 18} Z`} fill="url(#cs-fill)" />
            <path d={d} fill="none" stroke={phase === 'crashed' ? '#f43f5e' : '#38bdf8'} strokeWidth={3} strokeLinecap="round" />
          </>
        )}
        {phase === 'crashed' ? (
          <g transform={`translate(${tx},${ty})`}>
            <circle r={26} fill="#f97316" opacity="0.35" className="animate-ping" />
            <text fontSize={30} textAnchor="middle" dominantBaseline="central">💥</text>
          </g>
        ) : (
          <g transform={`translate(${tx},${ty}) rotate(${phase === 'idle' ? -45 : -40})`}>
            <text fontSize={26} textAnchor="middle" dominantBaseline="central">🚀</text>
          </g>
        )}
      </svg>
      {phase === 'cashed' && <p className="relative text-center text-sm font-bold text-jade-300">تم السحب ✔</p>}
      {phase === 'crashed' && <p className="relative text-center text-sm font-bold text-ruby-400">انفجر!</p>}
    </div>
  );
}
