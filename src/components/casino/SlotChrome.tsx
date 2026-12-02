import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Look-and-feel only: painted sky, pillar frame and control bar for the themed slots. Original SVG/CSS. */

export type SlotTheme = 'oly' | 'cry';

const PAL = {
  oly: {
    sky: ['#2b2f86', '#8f4fa0', '#ff8f5e', '#ffd49a'],
    sun: 'rgba(255,214,140,.95)',
    cloudLit: '#ffb98a',
    cloudShade: '#6b4a9e',
    metal: ['#fff1b0', '#e0a93a', '#8a5a10'],
    panel: ['#14307a', '#071443'],
    cell: 'rgba(110,165,255,.30)',
    bar: ['#5a1020', '#240710'],
    glow: 'rgba(255,196,96,.55)'
  },
  cry: {
    sky: ['#1a1450', '#5b2fa6', '#c66be0', '#ffd0f4'],
    sun: 'rgba(255,190,255,.9)',
    cloudLit: '#ffc6f0',
    cloudShade: '#4c2a8f',
    metal: ['#f3eaff', '#b48be8', '#5a3aa0'],
    panel: ['#2a1370', '#0b0524'],
    cell: 'rgba(200,150,255,.30)',
    bar: ['#2e1065', '#12062e'],
    glow: 'rgba(214,160,255,.55)'
  }
} as const;

/** Painted sky with a low sun, rim-lit cloud banks (parallax) and a lit temple/cavern pediment. */
export function SkyScene({ theme }: { theme: SlotTheme }) {
  const p = PAL[theme];
  const id = `sk-${theme}`;
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-0 h-[58%] w-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky[0]} />
          <stop offset="0.45" stopColor={p.sky[1]} />
          <stop offset="0.8" stopColor={p.sky[2]} />
          <stop offset="1" stopColor={p.sky[3]} />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.72" cy="0.78" r="0.55">
          <stop offset="0" stopColor={p.sun} />
          <stop offset="0.35" stopColor={p.sun} stopOpacity="0.35" />
          <stop offset="1" stopColor={p.sun} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-cl`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.cloudLit} stopOpacity="0.95" />
          <stop offset="0.5" stopColor={p.cloudLit} stopOpacity="0.35" />
          <stop offset="1" stopColor={p.cloudShade} stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.metal[0]} />
          <stop offset="0.5" stopColor={p.metal[1]} />
          <stop offset="1" stopColor={p.metal[2]} />
        </linearGradient>
        <filter id={`${id}-blur`}><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
      <rect width="400" height="300" fill={`url(#${id}-sky)`} />
      <rect width="400" height="300" fill={`url(#${id}-sun)`} />
      {/* far cloud bank */}
      <g className="tsl-par-a" filter={`url(#${id}-blur)`} opacity="0.85">
        <ellipse cx="60" cy="168" rx="70" ry="16" fill={`url(#${id}-cl)`} />
        <ellipse cx="170" cy="150" rx="58" ry="12" fill={`url(#${id}-cl)`} />
        <ellipse cx="320" cy="176" rx="82" ry="17" fill={`url(#${id}-cl)`} />
        <ellipse cx="380" cy="140" rx="44" ry="10" fill={`url(#${id}-cl)`} />
      </g>
      {/* near cloud bank, brighter rim light on top */}
      <g className="tsl-par-b" filter={`url(#${id}-blur)`}>
        <ellipse cx="-10" cy="212" rx="90" ry="22" fill={`url(#${id}-cl)`} />
        <ellipse cx="130" cy="226" rx="96" ry="20" fill={`url(#${id}-cl)`} />
        <ellipse cx="290" cy="214" rx="100" ry="24" fill={`url(#${id}-cl)`} />
        <ellipse cx="420" cy="230" rx="70" ry="18" fill={`url(#${id}-cl)`} />
      </g>
      {/* pediment (temple roof / crystal crown) lit from the sun side */}
      {theme === 'oly' ? (
        <g>
          <path d="M14 300 L200 188 L386 300 Z" fill="#101a4c" opacity="0.92" />
          <path d="M14 300 L200 188 L386 300" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="7" strokeLinejoin="round" />
          <path d="M40 300 L200 206 L360 300" fill="none" stroke="#ffd98a" strokeOpacity="0.35" strokeWidth="2" />
          <circle cx="200" cy="248" r="22" fill="#0a1236" stroke={`url(#${id}-gold)`} strokeWidth="4" />
          <path d="M200 232 l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z" fill="#ffe08a" opacity="0.95" />
        </g>
      ) : (
        <g>
          <path d="M0 300 L40 214 L80 262 L130 176 L170 250 L200 196 L232 250 L276 170 L322 258 L362 210 L400 300 Z" fill="#150a3e" opacity="0.92" />
          <path d="M0 300 L40 214 L80 262 L130 176 L170 250 L200 196 L232 250 L276 170 L322 258 L362 210 L400 300" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="4" strokeLinejoin="round" />
          <path d="M130 176 L118 226 L148 226 Z M276 170 L262 226 L292 226 Z" fill="#d9b8ff" opacity="0.55" />
        </g>
      )}
    </svg>
  );
}

/** Pillar frame around the reels: fluted metal columns, capitals, lintel, bevelled deep panel. */
export function ReelFrame({ theme, children, label }: { theme: SlotTheme; children: ReactNode; label?: string }) {
  const p = PAL[theme];
  const metal = `linear-gradient(90deg, ${p.metal[2]} 0%, ${p.metal[1]} 22%, ${p.metal[0]} 46%, ${p.metal[1]} 70%, ${p.metal[2]} 100%)`;
  const flute = 'repeating-linear-gradient(90deg, rgba(0,0,0,.28) 0 1px, transparent 1px 5px)';
  const Pillar = ({ side }: { side: 'l' | 'r' }) => (
    <div className={cn('pointer-events-none absolute bottom-3 top-3 z-20 w-5', side === 'l' ? '-left-3' : '-right-3')}>
      <div className="absolute inset-x-0 top-3 bottom-3 rounded-sm" style={{ background: `${flute}, ${metal}`, boxShadow: `0 0 16px ${p.glow}, inset 0 0 6px rgba(0,0,0,.45)` }} />
      <div className="absolute -inset-x-1.5 top-0 h-3.5 rounded-md" style={{ background: metal, boxShadow: '0 3px 6px rgba(0,0,0,.5)' }} />
      <div className="absolute -inset-x-1.5 bottom-0 h-3.5 rounded-md" style={{ background: metal, boxShadow: '0 -3px 6px rgba(0,0,0,.5)' }} />
    </div>
  );
  return (
    <div className="relative mx-auto mt-9 w-fit px-3 pb-3 pt-5">
      {/* lit pediment / crown above the lintel */}
      <svg className="pointer-events-none absolute -top-[34px] left-[-14px] right-[-14px] z-20 h-[40px] w-[calc(100%+28px)]" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`pd-${theme}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.metal[0]} />
            <stop offset="0.5" stopColor={p.metal[1]} />
            <stop offset="1" stopColor={p.metal[2]} />
          </linearGradient>
        </defs>
        {theme === 'oly' ? (
          <>
            <polygon points="0,20 50,1 100,20" fill={`url(#pd-${theme})`} />
            <polygon points="9,19 50,5 91,19" fill="#0b1650" />
            <polygon points="9,19 50,5 91,19" fill="none" stroke="#ffe3a0" strokeOpacity=".5" strokeWidth=".5" vectorEffect="non-scaling-stroke" />
          </>
        ) : (
          <>
            <polygon points="0,20 8,8 16,16 28,2 38,15 50,0 62,15 72,2 84,16 92,8 100,20" fill={`url(#pd-${theme})`} />
            <polygon points="10,19 28,7 38,17 50,6 62,17 72,7 90,19" fill="#1a0b48" />
          </>
        )}
      </svg>
      <div className="pointer-events-none absolute -top-[22px] left-1/2 z-30 h-5 w-5 -translate-x-1/2 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${p.metal[0]} 40%, ${p.metal[2]})`, boxShadow: `0 0 14px 3px ${p.glow}` }} />
      {/* lintel */}
      <div className="absolute inset-x-0 top-0 z-20 h-5 rounded-t-xl" style={{ background: `linear-gradient(180deg, ${p.metal[0]}, ${p.metal[1]} 55%, ${p.metal[2]})`, boxShadow: `0 4px 14px ${p.glow}` }}>
        <div className="absolute inset-x-2 bottom-0 h-1.5" style={{ background: 'repeating-linear-gradient(90deg, rgba(0,0,0,.35) 0 3px, transparent 3px 7px)' }} />
      </div>
      {label && (
        <div className="absolute left-1/2 top-[-9px] z-30 -translate-x-1/2 whitespace-nowrap rounded-md px-4 py-0.5 font-display text-[10px] font-black uppercase tracking-[0.18em] text-black" style={{ background: `linear-gradient(180deg, ${p.metal[0]}, ${p.metal[1]})`, boxShadow: `0 2px 8px ${p.glow}` }}>
          {label}
        </div>
      )}
      <Pillar side="l" />
      <Pillar side="r" />
      <div
        className="relative z-10 rounded-xl p-2"
        style={{
          background: `radial-gradient(120% 90% at 50% 0%, ${p.panel[0]}, ${p.panel[1]})`,
          boxShadow: `inset 0 0 0 1.5px rgba(255,220,140,.45), inset 0 10px 30px rgba(0,0,0,.55), 0 14px 40px rgba(0,0,0,.55)`
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function cellStyle(theme: SlotTheme): React.CSSProperties {
  const p = PAL[theme];
  return {
    background: `radial-gradient(90% 80% at 50% 18%, ${p.cell}, rgba(8,16,58,.88) 70%)`,
    boxShadow: 'inset 0 0 0 1px rgba(255,220,140,.14), inset 0 -6px 10px rgba(0,0,0,.4)'
  };
}

/** Bottom control bar: balance, bet stepper, big round spin button, win readout. */
export function ControlBar({
  theme,
  balance,
  bet,
  win,
  spinning,
  disabled,
  spinLabel,
  balanceLabel,
  betLabel,
  winLabel,
  onMinus,
  onPlus,
  onSpin,
  chips,
  extras
}: {
  theme: SlotTheme;
  balance: number;
  bet: number;
  win: number;
  spinning: boolean;
  disabled: boolean;
  spinLabel: string;
  balanceLabel: string;
  betLabel: string;
  winLabel: string;
  onMinus: () => void;
  onPlus: () => void;
  onSpin: () => void;
  chips: ReactNode;
  extras?: ReactNode;
}) {
  const p = PAL[theme];
  const ring = `conic-gradient(from 200deg, ${p.metal[2]}, ${p.metal[0]}, ${p.metal[1]}, ${p.metal[2]}, ${p.metal[0]}, ${p.metal[2]})`;
  const step = (fn: () => void, s: string) => (
    <button type="button" onClick={fn} aria-label={s} className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/40 text-lg font-black text-gold-200 active:scale-90">
      {s === '+' ? '+' : '−'}
    </button>
  );
  return (
    <div className="relative overflow-hidden rounded-3xl border border-gold-500/40 p-3" style={{ background: `linear-gradient(180deg, ${p.bar[0]}, ${p.bar[1]})`, boxShadow: `0 -1px 0 rgba(255,220,140,.4) inset, 0 10px 30px rgba(0,0,0,.5)` }}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${p.metal[0]}, transparent)` }} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="min-w-0 space-y-1 text-left">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">{balanceLabel}</p>
          <p className="truncate font-display text-lg font-black text-gold-200">{balance.toLocaleString('en-US')}</p>
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">{winLabel}</p>
          <p className="truncate font-display text-base font-black text-white">{win > 0 ? win.toLocaleString('en-US') : '0'}</p>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onSpin}
          aria-label={spinLabel}
          className="relative grid h-[84px] w-[84px] place-items-center rounded-full transition active:scale-95 disabled:opacity-50"
          style={{ background: ring, boxShadow: `0 0 26px ${p.glow}, 0 6px 14px rgba(0,0,0,.6), inset 0 0 0 2px rgba(0,0,0,.35)` }}
        >
          <span className="grid h-[66px] w-[66px] place-items-center rounded-full" style={{ background: 'radial-gradient(80% 80% at 35% 25%, #28336e, #0a1030)', boxShadow: 'inset 0 3px 8px rgba(255,255,255,.18), inset 0 -6px 10px rgba(0,0,0,.6)' }}>
            <svg viewBox="0 0 40 40" className={cn('h-9 w-9', spinning && 'tsl-turn')} fill="none" stroke={p.metal[0]} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M31 14a12 12 0 0 0-21-3" />
              <path d="M10 5v6h6" />
              <path d="M9 26a12 12 0 0 0 21 3" />
              <path d="M30 35v-6h-6" />
            </svg>
          </span>
        </button>
        <div className="min-w-0 space-y-1.5 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">{betLabel}</p>
          <div className="flex items-center justify-end gap-2">
            {step(onMinus, '-')}
            <span className="min-w-[3.2rem] text-center font-display text-lg font-black text-white">{bet}</span>
            {step(onPlus, '+')}
          </div>
        </div>
      </div>
      {extras && <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(0, 1fr))' }}>{extras}</div>}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">{chips}</div>
    </div>
  );
}
