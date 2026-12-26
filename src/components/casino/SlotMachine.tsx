'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { fmt } from '@/lib/client';
import { sfx } from '@/lib/sfx';
import type { GameTheme } from '@/lib/gameTheme';
import { PAYLINES } from '@/lib/gameTheme';
import { points } from '@/lib/format/money';

export type SlotOutcome = {
  grid: number[][];
  symbols: string[][];
  lines: { line: number; symbol: number; count: number; amount: number }[];
  scatters: number;
};

export type SlotResult = {
  betId: string;
  bet: number;
  payout: number;
  multiplier: number;
  balance: number;
  outcome: Record<string, unknown>;
  detailAr: string;
  detailEn: string;
};

type Props = {
  theme: GameTheme;
  bet: number;
  busy: boolean;
  onPlay: (p: Record<string, unknown>) => Promise<SlotResult | null>;
  last: SlotResult | null;
  nameAr: string;
  nameEn: string;
  lang: 'ar' | 'en';
  rtp: string;
};

const REELS = 5;
const ROWS = 3;

/** Random-looking filler used while the reels are still spinning. */
function randomColumn(theme: GameTheme): number[] {
  return [0, 1, 2].map(() => Math.floor(Math.random() * theme.symbols.length));
}

export default function SlotMachine({ theme, bet, busy, onPlay, last, nameAr, nameEn, lang, rtp }: Props) {
  const [grid, setGrid] = useState<number[][]>(() => [0, 1, 2, 3, 4].map(() => [3, 4, 5]));
  const [spinning, setSpinning] = useState(false);
  const [stopped, setStopped] = useState<number>(REELS);
  const [winLines, setWinLines] = useState<number[]>([]);
  const [celebrate, setCelebrate] = useState<'none' | 'win' | 'big' | 'mega'>('none');
  const [auto, setAuto] = useState(0);
  const [turbo, setTurbo] = useState(false);
  const [flash, setFlash] = useState(0);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      timers.current.forEach(clearTimeout);
    };
  }, []);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const spin = useCallback(async () => {
    if (busy || spinning) return;
    clearTimers();
    setSpinning(true);
    setStopped(0);
    setWinLines([]);
    setCelebrate('none');
    sfx.spin();

    // Flicker each column independently until its own stop time.
    const stopDelays = turbo ? [120, 200, 280, 360, 440] : [420, 620, 820, 1020, 1220];
    const flicker = setInterval(() => {
      setGrid((g) => g.map((col, i) => (i >= stopped ? randomColumn(theme) : col)));
    }, turbo ? 45 : 70);
    timers.current.push(flicker as unknown as ReturnType<typeof setTimeout>);

    const result = await onPlay({});
    if (!alive.current) return;

    const outcome = result?.outcome as unknown as SlotOutcome | undefined;
    const finalGrid = outcome?.grid;

    stopDelays.forEach((d, i) => {
      const t = setTimeout(() => {
        if (!alive.current) return;
        setStopped(i + 1);
        sfx.reelStop();
        if (finalGrid) {
          setGrid((g) => g.map((col, idx) => (idx === i ? finalGrid[i] : col)));
        }
      }, d);
      timers.current.push(t);
    });

    const done = setTimeout(() => {
      if (!alive.current) return;
      clearInterval(flicker);
      if (finalGrid) setGrid(finalGrid);
      setSpinning(false);
      setStopped(REELS);

      if (outcome?.lines?.length) {
        setWinLines(outcome.lines.map((l) => l.line));
        setFlash((f) => f + 1);
      }
      const m = result?.multiplier ?? 0;
      if (m > 0) sfx.win(m);
      else sfx.lose();
      if (m >= 25) setCelebrate('mega');
      else if (m >= 8) setCelebrate('big');
      else if (m > 0) setCelebrate('win');
      else setCelebrate('none');
    }, stopDelays[stopDelays.length - 1] + 120);
    timers.current.push(done);
  }, [busy, spinning, onPlay, theme, turbo, stopped]);

  // Autoplay driver.
  useEffect(() => {
    if (auto <= 0) return;
    if (spinning || busy) return;
    const t = setTimeout(() => {
      setAuto((a) => Math.max(0, a - 1));
      void spin();
    }, 900);
    return () => clearTimeout(t);
  }, [auto, spinning, busy, spin]);

  const winCells = useMemo(() => {
    const set = new Set<string>();
    if (!winLines.length) return set;
    const outcome = last?.outcome as unknown as SlotOutcome | undefined;
    for (const l of outcome?.lines ?? []) {
      if (!winLines.includes(l.line)) continue;
      const pattern = PAYLINES[l.line];
      for (let r = 0; r < l.count; r++) set.add(`${r}:${pattern[r]}`);
    }
    return set;
  }, [winLines, last]);

  const mult = last?.multiplier ?? 0;

  return (
    <div className="space-y-4">
      {/* ── Cabinet ─────────────────────────────────────────────── */}
      <div className={cn('slot-cabinet', `slot-cabinet--${theme.frame}`)} style={{ ['--c1' as string]: theme.c1, ['--c2' as string]: theme.c2 }}>
        <div className="slot-cabinet__glow" aria-hidden />
        <div className="slot-cabinet__rail" aria-hidden />

        <div className="relative z-10 flex items-center justify-between gap-2 px-1 pb-3">
          <div className="flex items-center gap-2">
            <span className="slot-crest">{theme.crest}</span>
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-white/40">FORTRESS SLOTS</p>
              <p className="font-display text-sm font-black text-white">{lang === 'ar' ? nameAr : nameEn}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="slot-pill">{lang === 'ar' ? 'عائد اللاعب' : 'Player RTP'} {rtp}</span>
            <span className="slot-pill slot-pill--gold">10 {lang === 'ar' ? 'خط' : 'lines'}</span>
          </div>
        </div>

        {/* Reels */}
        <div className="slot-reels relative z-10">
          {Array.from({ length: REELS }).map((_, r) => (
            <div key={r} className="slot-reel">
              {Array.from({ length: ROWS }).map((__, row) => {
                const idx = grid[r]?.[row] ?? 3;
                const glyph = theme.symbols[idx] ?? '⭐';
                const isWin = winCells.has(`${r}:${row}`);
                const isScatter = idx === 0 && !spinning;
                return (
                  <div
                    key={row}
                    className={cn(
                      'slot-cell',
                      spinning && r >= stopped && 'slot-cell--spin',
                      isWin && 'slot-cell--win',
                      isScatter && 'slot-cell--scatter'
                    )}
                    style={{ animationDelay: `${r * 40 + row * 20}ms` }}
                  >
                    <span className={cn('slot-glyph', `slot-glyph--${theme.glyph}`)}>{glyph}</span>
                  </div>
                );
              })}
            </div>
          ))}

          {/* Payline overlay */}
          {winLines.length > 0 && !spinning && (
            <svg className="slot-lines" viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden>
              {winLines.map((li) => {
                const pattern = PAYLINES[li];
                const pts = pattern.map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' ');
                return (
                  <polyline
                    key={li}
                    points={pts}
                    fill="none"
                    stroke="url(#slotLineGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.85"
                  />
                );
              })}
              <defs>
                <linearGradient id="slotLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#f5dd8a" />
                  <stop offset="50%" stopColor="#fff6cf" />
                  <stop offset="100%" stopColor="#d4af37" />
                </linearGradient>
              </defs>
            </svg>
          )}

          {/* Celebration overlay */}
          {celebrate !== 'none' && !spinning && (
            <div className={cn('slot-celebrate', `slot-celebrate--${celebrate}`)} key={`${flash}-${celebrate}`}>
              <div className="slot-celebrate__burst" aria-hidden>
                {Array.from({ length: 14 }).map((_, i) => (
                  <span key={i} style={{ ['--i' as string]: i }} />
                ))}
              </div>
              <div className="slot-celebrate__text">
                <p className="text-[11px] uppercase tracking-[0.3em] text-white/70">
                  {celebrate === 'mega' ? 'MEGA WIN' : celebrate === 'big' ? 'BIG WIN' : 'WIN'}
                </p>
                <p className="font-display text-3xl font-black text-gold-200 drop-shadow-[0_2px_16px_rgba(212,175,55,0.8)]">
                  {mult.toFixed(2)}×
                </p>
                <p className="text-xs font-bold text-white/80">{points(Math.floor(bet * mult), lang)} ◈</p>
              </div>
            </div>
          )}
        </div>

        {/* Feature strip */}
        <div className="relative z-10 mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-gold-300">
            <span aria-hidden>✦</span> {lang === 'ar' ? theme.featureAr : theme.featureEn}
          </span>
          <span className="text-[10px] text-white/40">
            {lang === 'ar' ? '3+ ألماسة = تشتيت' : '3+ scatter = bonus'}
          </span>
        </div>
      </div>

      {/* ── Controls ────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => void spin()}
          disabled={busy || spinning}
          className="btn-gold relative flex-1 overflow-hidden text-base"
        >
          {spinning ? (lang === 'ar' ? 'بتلف…' : 'Spinning…') : `${lang === 'ar' ? 'لف' : 'Spin'} · ${points(bet, lang)} ◈`}
        </button>

        <button
          onClick={() => setTurbo((t) => !t)}
          className={cn('chip-btn', turbo && 'chip-btn-active')}
          title={lang === 'ar' ? 'لف سريع' : 'Turbo'}
        >
          ⚡ {lang === 'ar' ? 'سريع' : 'Turbo'}
        </button>

        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
          {[0, 10, 25, 50].map((n) => (
            <button
              key={n}
              onClick={() => setAuto(n)}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition',
                auto === n ? 'bg-gold-500 text-ink-950' : 'text-white/60 hover:bg-white/10'
              )}
            >
              {n === 0 ? (lang === 'ar' ? 'يدوي' : 'Manual') : n}
            </button>
          ))}
        </div>
      </div>

      {auto > 0 && (
        <p className="text-center text-[11px] text-gold-300">
          {lang === 'ar' ? `لف تلقائي متبقّي: ${auto}` : `Autoplay left: ${auto}`}
        </p>
      )}

      {/* ── Result line ─────────────────────────────────────────── */}
      {last && !spinning && (
        <div
          className={cn(
            'rounded-xl border px-3 py-2 text-center text-xs font-bold',
            last.multiplier > 0
              ? 'border-jade-500/40 bg-jade-500/10 text-jade-300'
              : 'border-white/10 bg-white/[0.03] text-white/45'
          )}
        >
          {lang === 'ar' ? last.detailAr : last.detailEn}
          {last.multiplier > 0 && ` · +${points(last.payout, lang)} ◈`}
        </div>
      )}

      {/* ── Paytable ────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
          {lang === 'ar' ? 'جدول الأرباح' : 'Paytable'}
        </p>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {theme.symbols.slice(0, 4).map((s, i) => (
            <div key={i} className="paytable-cell justify-between">
              <span className="flex items-center gap-1 text-base">
                {s}
                <span className="text-[10px] text-white/40">×3</span>
              </span>
              <span className="font-bold text-gold-300">{(i === 0 ? 2.5 : i === 1 ? 2 : i === 2 ? 1.5 : 1) * 2.76 > 0 ? `${((i === 0 ? 2.5 : i === 1 ? 2 : i === 2 ? 1.5 : 1) * 2.76).toFixed(2)}×` : ''}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {theme.symbols.slice(4).map((s, i) => (
            <div key={i} className="paytable-cell justify-between">
              <span className="flex items-center gap-1 text-base">
                {s}
                <span className="text-[10px] text-white/40">×3</span>
              </span>
              <span className="font-bold text-gold-300">
                {([0.6, 0.4, 0.3][i] * 2.76).toFixed(2)}×
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
