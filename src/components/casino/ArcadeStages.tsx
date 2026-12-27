'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { boardArt } from '@/lib/v5/art';

/**
 * The stages the games are played on.
 *
 * Each one is its own little scene: it draws the game, runs the motion, and
 * reports nothing back to the server. The round is already settled when these
 * animate; they only decide how the result is revealed.
 */

/* ── Aviator ──────────────────────────────────────────────────────── */

export function AviatorStage({
  phase,
  crashPoint,
  target,
  payout,
  onDone
}: {
  phase: 'idle' | 'flying' | 'won' | 'lost';
  crashPoint: number;
  target: number;
  payout: number;
  onDone?: () => void;
}) {
  const [t, setT] = useState(0); // 0..1 along the flight
  const raf = useRef<number | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    if (phase !== 'flying') return;
    startedAt.current = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - startedAt.current) / 2400);
      setT(p);
      if (p < 1) raf.current = requestAnimationFrame(step);
      else onDone?.();
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [phase, onDone]);

  const shown = phase === 'flying' ? 1 + (crashPoint - 1) * t : crashPoint;
  const curve = (p: number) => {
    const x = 6 + p * 78;
    const y = 88 - Math.pow(p, 1.35) * 62;
    return { x, y };
  };
  const head = curve(t);
  const trail = Array.from({ length: 40 }, (_, i) => curve((i / 39) * Math.max(t, 0.001)));
  const ghost = Array.from({ length: 30 }, (_, i) => curve(i / 29));

  return (
    <div
      className={cn(
        'relative h-[290px] overflow-hidden rounded-2xl border transition',
        phase === 'lost' ? 'border-ruby-500/60' : 'border-gold-400/25'
      )}
    >
      {boardArt('aviator') ? (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-90"
          style={{ backgroundImage: `url(${boardArt('aviator')})` }}
        />
      ) : null}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_-10%,rgba(94,150,255,.18),transparent_55%),linear-gradient(180deg,rgba(4,7,15,.55),rgba(4,7,15,.86))]" />
      {Array.from({ length: 26 }).map((_, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white/60"
          style={{ left: `${(i * 37) % 96}%`, top: `${(i * 61) % 70}%`, width: 1.4, height: 1.4, opacity: 0.15 + (i % 4) / 20 }}
        />
      ))}

      {/* the curve drawing itself */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <polyline
          points={ghost.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke="#ffd75e"
          strokeWidth={0.8}
          strokeDasharray="2 3"
          opacity={0.22}
        />
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1="4" y1={20 + i * 22} x2="96" y2={20 + i * 22} stroke="#ffffff" strokeWidth="0.15" opacity={0.06} />
        ))}
        <polyline
          points={trail.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke="url(#trailGrad)"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="trailGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#e9c968" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#ffd75e" stopOpacity="0.95" />
          </linearGradient>
        </defs>
      </svg>

      {/* the plane rides the head of the curve */}
      <div
        className="absolute transition-transform duration-100"
        style={{ left: `${head.x}%`, top: `${head.y}%`, transform: 'translate(-50%,-50%) rotate(-22deg)' }}
      >
        {/* The plane is the render from the tile, not a drawn shape: the board
            has to look like a still from the same game the tile sells. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/gen/obj-plane.png"
          alt=""
          className="w-[124px] drop-shadow-[0_12px_26px_rgba(0,0,0,.9)]"
          style={{ transform: 'scaleX(-1)' }}
        />
      </div>

      <div className="absolute inset-x-0 top-3 text-center">
        <p
          className={cn(
            'font-display text-4xl font-black tabular-nums transition-colors',
            phase === 'lost' ? 'text-ruby-400' : 'text-gold-300'
          )}
        >
          {phase === 'idle'
            ? `${target.toFixed(2)}×`
            : phase === 'flying'
              ? `${Math.max(1, shown).toFixed(2)}×`
              : phase === 'won'
                ? `${target.toFixed(2)}×`
                : '0×'}
        </p>
        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
          {phase === 'idle' && `الهدف ${target.toFixed(2)}×`}
          {phase === 'flying' && 'الطيارة طلعت'}
          {/* The big number is what he walked away with. The plane's peak is the
              smaller line under it, so a ×12 flight he left at ×2 cannot read as
              a ×12 win. */}
          {phase === 'won' && `+${payout} نقطة · طارت عند ${crashPoint.toFixed(2)}×`}
          {phase === 'lost' && `طارت عند ${crashPoint.toFixed(2)}× · مفيش قفزة`}
        </p>
      </div>

      {phase === 'lost' ? (
        <div className="absolute inset-0 grid place-items-center bg-ruby-500/10">
          <span className="rounded-xl border border-ruby-500/50 bg-black/60 px-4 py-2 text-sm font-black text-ruby-300">
            طارت عند {crashPoint.toFixed(2)}×
          </span>
        </div>
      ) : null}


      <div className="absolute inset-x-0 bottom-2 flex justify-center gap-2 text-[10px] text-white/30">
        <span>0×</span>
        <span className="flex-1 border-b border-dashed border-white/10" />
        <span>{Math.max(2, crashPoint).toFixed(2)}×</span>
      </div>
    </div>
  );
}

/* ── Scratch card ─────────────────────────────────────────────────── */

const SYMBOL_GLYPH: Record<string, string> = { cherry: '🍒', lemon: '🍋', bell: '🔔', diamond: '💎', seven: '7️⃣' };

export function ScratchStage({
  grid,
  revealed,
  prize,
  multiplier,
  onScratched
}: {
  grid: string[];
  revealed: boolean;
  prize: number;
  multiplier: number;
  onScratched?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cleared, setCleared] = useState(0);
  const drawing = useRef(false);
  const done = useRef(false);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !revealed) return;
    const rect = c.getBoundingClientRect();
    c.width = rect.width;
    c.height = rect.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    grad.addColorStop(0, '#8a6f22');
    grad.addColorStop(0.35, '#e9c968');
    grad.addColorStop(0.55, '#a8862c');
    grad.addColorStop(1, '#6d5518');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#fff8dc';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect(Math.random() * rect.width, Math.random() * rect.height, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(20,14,4,.72)';
    ctx.font = 'bold 13px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('اخدش بإيدك على الكارت', rect.width / 2, rect.height / 2);
    setCleared(0);
    done.current = false;
  }, [revealed]);

  const scratchAt = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c || done.current) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const pct = Math.min(100, cleared + 3);
    setCleared(pct);
    if (pct >= 45) {
      done.current = true;
      ctx.clearRect(0, 0, rect.width, rect.height);
      setCleared(100);
      onScratched?.();
    }
  };

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-gold-500/40 bg-[#0d1a10] bg-cover bg-center p-4 shadow-[0_22px_44px_-20px_rgba(0,0,0,.95)]"
      style={{ backgroundImage: "url('/art/gen/obj-scratch-card.png')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(0,0,0,.25),rgba(0,0,0,.72)_78%)]" />
      <div className="relative mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-gold-300/80">
        <span>FORTRESS SCRATCH</span>
        <span>{revealed ? (multiplier > 0 ? `${multiplier}×` : 'لا جائزة') : 'بطاقة جديدة'}</span>
      </div>
      <div className="relative mx-auto my-3 max-w-[268px]">
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 9 }).map((_, i) => {
            const sym = grid[i];
            const isLine = i === 3 || i === 4 || i === 5;
            return (
              <div
                key={i}
                className={cn(
                  'relative grid aspect-square place-items-center overflow-hidden rounded-lg border text-3xl',
                  isLine ? 'border-gold-400/60' : 'border-white/10',
                  revealed
                    ? 'bg-white/[0.03]'
                    : 'bg-[linear-gradient(135deg,rgba(107,83,22,.92)_0%,rgba(233,201,104,.94)_22%,rgba(138,111,34,.92)_46%,rgba(246,226,164,.95)_68%,rgba(107,83,22,.92)_100%)]'
                )}
              >
                {!revealed ? (
                  <span className="pointer-events-none absolute inset-0 grid place-items-center text-[10px] font-black tracking-[0.2em] text-black/45">
                    اخدش
                  </span>
                ) : null}
                {revealed ? SYMBOL_GLYPH[sym] ?? '🍒' : ''}
              </div>
            );
          })}
        </div>
        {revealed && cleared < 100 ? (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full cursor-crosshair rounded-lg"
            onPointerDown={(e) => {
              drawing.current = true;
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (drawing.current) scratchAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              drawing.current = false;
            }}
            onPointerLeave={() => {
              drawing.current = false;
            }}
          />
        ) : null}
      </div>
      <p className={cn('mt-2 text-center text-[11px] font-bold', prize > 0 ? 'text-gold-300' : 'text-white/40')}>
        {revealed ? (prize > 0 ? `كسبت ${prize} نقطة` : 'مفيش ثلاث متشابهين على خط الفوز') : 'خط الفوز هو الصف اللي في النص'}
      </p>
    </div>
  );
}

/* ── Colour wheel ─────────────────────────────────────────────────── */

export function ColorStage({
  number,
  colour,
  spinning,
  bet
}: {
  number: number | null;
  colour: string | null;
  spinning: boolean;
  bet: string;
}) {
  const segments = useMemo(
    () =>
      Array.from({ length: 10 }, (_, n) => ({
        n,
        colour: [1, 3, 7, 9].includes(n) ? 'red' : [2, 4, 6, 8].includes(n) ? 'green' : 'violet'
      })),
    []
  );
  const fill: Record<string, string> = { red: '#c8102e', green: '#0f7a3d', violet: '#6d28d9' };
  const angle = number !== null ? -(number * 36 + 18) : 0;

  return (
    <div className="relative grid place-items-center rounded-2xl border border-gold-500/25 bg-[radial-gradient(ellipse_at_50%_0%,rgba(212,175,55,.16),transparent_60%),linear-gradient(180deg,#120a1c,#06050b)] py-5">
      <div className="relative h-52 w-52">
        <div
          className="absolute inset-0 rounded-full border-2 border-gold-400/60 shadow-[0_0_50px_rgba(212,175,55,.28)] transition-transform duration-[2200ms] ease-out"
          style={{ transform: `rotate(${spinning ? angle - 1080 : angle}deg)` }}
        >
          <svg viewBox="0 0 100 100" className="h-full w-full">
            {segments.map((s) => {
              const a0 = ((s.n * 36 - 90) * Math.PI) / 180;
              const a1 = (((s.n + 1) * 36 - 90) * Math.PI) / 180;
              const R = 48;
              return (
                <g key={s.n}>
                  <path
                    d={`M50 50 L${50 + Math.cos(a0) * R} ${50 + Math.sin(a0) * R} A${R} ${R} 0 0 1 ${50 + Math.cos(a1) * R} ${50 + Math.sin(a1) * R} Z`}
                    fill={fill[s.colour]}
                    opacity={0.92}
                  />
                  <text
                    x={50 + Math.cos((a0 + a1) / 2) * 36}
                    y={50 + Math.sin((a0 + a1) / 2) * 36 + 3}
                    textAnchor="middle"
                    fontSize="7"
                    fontWeight="900"
                    fill="#fff"
                  >
                    {s.n}
                  </text>
                </g>
              );
            })}
            <circle cx="50" cy="50" r="9" fill="#0a0a0f" stroke="#e9c968" strokeWidth="1.2" />
            <text x="50" y="53" textAnchor="middle" fontSize="7" fill="#e9c968" fontWeight="900">
              {number ?? '?'}
            </text>
          </svg>
        </div>
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 text-gold-300">▼</div>
      </div>
      <p className="mt-3 text-[11px] font-bold text-white/50">
        {number !== null ? `${number} · ${colour === 'red' ? 'أحمر' : colour === 'green' ? 'أخضر' : 'بنفسجي'}` : bet === 'number' ? 'رهان على رقم' : 'رهان على لون'}
      </p>
    </div>
  );
}

/* ── Coin flip ────────────────────────────────────────────────────── */

export function CoinStage({ flipping, face }: { flipping: boolean; face: 'heads' | 'tails' | null }) {
  return (
    <div
      className="relative grid min-h-[260px] place-items-center gap-3 overflow-hidden rounded-2xl border border-gold-500/30 bg-[#06050b] bg-cover bg-center py-7"
      style={boardArt('coin-flip') ? { backgroundImage: `url(${boardArt('coin-flip')})` } : undefined}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(0,0,0,.2),rgba(6,5,11,.8)_80%)]" />
      <div className="[perspective:900px]">
        <div
          className={cn('relative h-28 w-28 transition-transform duration-700', flipping && 'animate-[spin_0.45s_linear_infinite]')}
          style={{ transformStyle: 'preserve-3d', transform: flipping ? undefined : face === 'tails' ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          {(['heads', 'tails'] as const).map((side, i) => (
            <div
              key={side}
              className="absolute inset-0 grid place-items-center"
              style={{ transform: `rotateY(${i * 180}deg) translateZ(0.1px)`, backfaceVisibility: 'hidden' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/art/gen/obj-coin-${side}.png`}
                alt=""
                className="h-full w-full object-contain drop-shadow-[0_0_38px_rgba(212,175,55,.5)]"
              />
            </div>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-white/40">{flipping ? 'العملة في الهوا' : face ? (face === 'heads' ? 'صورة' : 'كتابة') : 'اختار الوجه وابدأ'}</p>
    </div>
  );
}
