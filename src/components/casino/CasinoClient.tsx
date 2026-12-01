'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError, fmt } from '@/lib/client';
import { cn } from '@/lib/utils';
import SlotMachine from './SlotMachine';
import { themeFor } from '@/lib/gameTheme';
import type { CatalogGame } from '@/lib/casinoCatalog';

type Limits = { minBet: number; maxBet: number; maxDailyLoss: number; maxPayout: number };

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

type Card = { r: number; s: number };

type BjState = {
  betId: string;
  bet: number;
  balance: number;
  state: { player: Card[]; dealer: Card[]; bet: number; doubled: boolean; done: boolean } | null;
  done: boolean;
  payout: number;
  multiplier: number;
  detailAr: string;
  detailEn: string;
};

/** Look of the flagship slot: the engine returns a 5x3 grid with 10 paylines. */
const SLOTS_ENTRY: CatalogGame = {
  slug: 'slots',
  nameEn: 'Lucky Slots',
  nameAr: 'ماكينة الحظ',
  provider: 'Fortress',
  category: 'SLOTS',
  engine: 'SLOTS',
  rtp: '95%',
  volatility: 'medium',
  symbol: '🎰',
  c1: '#a21caf',
  c2: '#4c1d95'
};

const SUITS = ['♠', '♥', '♦', '♣'];

function cardText(c: Card) {
  const rank = c.r === 1 ? 'A' : c.r === 11 ? 'J' : c.r === 12 ? 'Q' : c.r === 13 ? 'K' : String(c.r);
  return { rank, suit: SUITS[c.s] ?? '♠', red: c.s === 1 || c.s === 2 };
}

function handTotal(cards: Card[]) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.r === 1) {
      aces++;
      total += 11;
    } else total += Math.min(10, c.r);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

export function CasinoClient({
  game,
  initialBalance,
  limits,
  seedHash,
  clientSeed,
  lang = 'ar'
}: {
  lang?: 'ar' | 'en';
  game: string;
  initialBalance: number;
  limits: Limits;
  seedHash: string;
  clientSeed: string;
}) {
  const [balance, setBalance] = useState(initialBalance);
  const [bet, setBet] = useState(Math.max(limits.minBet, 50));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [last, setLast] = useState<PlayRes | null>(null);
  const [history, setHistory] = useState<{ id: string; label: string; win: boolean; amount: number }[]>([]);

  // The API speaks UPPERCASE enums (DICE, CRASH...), the UI keys are lowercase.
  // Normalising here is what makes the game boards actually render.
  const g = game.toLowerCase();

  async function play(params: Record<string, unknown>): Promise<PlayRes | null> {
    setBusy(true);
    setError('');
    try {
      const r = await api<PlayRes>('/api/casino/bet', { method: 'POST', json: { game, bet, params } });
      setBalance(r.balance);
      setLast(r);
      setHistory((h) =>
        [
          { id: r.betId, label: `${r.multiplier}×`, win: r.payout > r.bet, amount: r.payout - r.bet },
          ...h
        ].slice(0, 8)
      );
      return r;
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر تنفيذ الرهان');
      return null;
    } finally {
      setBusy(false);
    }
  }

  const quick = [limits.minBet, 50, 100, 250, 500, 1000].filter((v, i, a) => v <= limits.maxBet && a.indexOf(v) === i);

  return (
    <div className="space-y-5">
      <div className="casino-shell">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-2xl backdrop-blur">
              {GAME_META[g]?.icon ?? '🎰'}
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-white/45">FORTRESS CASINO</p>
              <h1 className="font-display text-xl font-black text-white sm:text-2xl">{GAME_META[g]?.ar ?? game}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="casino-stat">
              <p className="text-[10px] text-white/45">رصيدك</p>
              <p className="font-display text-base font-bold text-gold-300">{fmt(balance)} ★</p>
            </div>
            <div className="casino-stat">
              <p className="text-[10px] text-white/45">الرهان</p>
              <p className="font-display text-base font-bold text-white">{fmt(bet)}</p>
            </div>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
            <button
              className="grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10"
              onClick={() => setBet((b) => Math.max(limits.minBet, Math.floor(b / 2)))}
            >
              −
            </button>
            <input
              type="number"
              value={bet}
              min={limits.minBet}
              max={limits.maxBet}
              onChange={(e) => setBet(Math.max(limits.minBet, Math.min(limits.maxBet, Number(e.target.value) || limits.minBet)))}
              className="w-20 bg-transparent text-center text-sm font-bold text-white outline-none"
            />
            <button
              className="grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10"
              onClick={() => setBet((b) => Math.min(limits.maxBet, Math.floor(b * 2)))}
            >
              +
            </button>
          </div>
          {quick.map((v) => (
            <button key={v} className={cn('bet-chip', bet === v && 'ring-1 ring-gold-300')} onClick={() => setBet(v)}>
              {fmt(v)}
            </button>
          ))}
          <button className="bet-chip" onClick={() => setBet(Math.min(limits.maxBet, balance))}>
            الكل
          </button>
        </div>

        {error && (
          <p className="relative mt-3 rounded-xl border border-ruby-500/40 bg-ruby-500/10 px-3 py-2 text-xs text-ruby-300">{error}</p>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="casino-card p-4 sm:p-6">
          {g === 'slots' && (
            <SlotMachine
              theme={themeFor(SLOTS_ENTRY)}
              bet={bet}
              busy={busy}
              onPlay={play}
              last={last}
              nameAr="ماكينة الحظ"
              nameEn="Lucky Slots"
              lang={lang}
              rtp="95%"
            />
          )}
          {g === 'roulette' && <Roulette busy={busy} onPlay={play} last={last} />}
          {g === 'dice' && <Dice busy={busy} onPlay={play} last={last} />}
          {g === 'crash' && <Crash busy={busy} onPlay={play} last={last} />}
          {g === 'plinko' && <Plinko busy={busy} onPlay={play} last={last} />}
          {g === 'blackjack' && (
            <Blackjack
              bet={bet}
              busy={busy}
              setBusy={setBusy}
              onBalance={setBalance}
              balance={balance}
              onError={setError}
            />
          )}
        </div>

        <aside className="space-y-4">
          <div className="casino-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">آخر الجولات</h2>
            <div className="mt-3 space-y-1.5">
              {history.length === 0 && <p className="text-[11px] text-white/35">لسه مفيش جولات — ابدأ اللعب.</p>}
              {history.map((h) => (
                <div key={h.id} className="flex items-center justify-between rounded-lg bg-black/30 px-2.5 py-1.5 text-[11px]">
                  <span className={cn('font-bold', h.win ? 'text-jade-400' : 'text-white/45')}>{h.label}</span>
                  <span className={cn('font-mono', h.amount >= 0 ? 'text-jade-400' : 'text-ruby-400')}>
                    {h.amount >= 0 ? '+' : ''}
                    {fmt(h.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <ProvablyFair seedHash={seedHash} clientSeed={clientSeed} />

          <div className="casino-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">قواعد مهمة</h2>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-white/50">
              <li>• الرهان بالنقاط فقط — النقاط مش فلوس ومش بتُشترى.</li>
              <li>• كل نتيجة بتتحسب على الخادم ببذرة عادلة (Provably Fair).</li>
              <li>• حد أقصى للرهان {fmt(limits.maxBet)} نقطة، وحد خسارة يومي {fmt(limits.maxDailyLoss)} نقطة.</li>
              <li>• أي فوز بيتحوّل لنقاط فورًا في محفظتك.</li>
            </ul>
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(GAME_META).map(([slug, m]) => (
          <Link
            key={slug}
            href={`/casino/${slug}`}
            className={cn(
              'chip-btn',
              slug === game && 'border-gold-400/60 bg-gold-500/15 text-gold-200'
            )}
          >
            <span>{m.icon}</span>
            {m.ar}
          </Link>
        ))}
      </div>
    </div>
  );
}

const GAME_META: Record<string, { ar: string; icon: string }> = {
  slots: { ar: 'ماكينة الحظ', icon: '🎰' },
  roulette: { ar: 'الروليت', icon: '🎡' },
  dice: { ar: 'النرد', icon: '🎲' },
  crash: { ar: 'كراش', icon: '🚀' },
  plinko: { ar: 'بلينكو', icon: '🔻' },
  blackjack: { ar: 'بلاك جاك', icon: '🃏' }
};

function ResultBanner({ last }: { last: PlayRes | null }) {
  if (!last) return null;
  const win = last.payout > last.bet;
  return (
    <div
      className={cn(
        'mt-4 rounded-xl border px-3 py-2 text-center text-sm font-bold',
        win
          ? 'border-jade-400/40 bg-jade-500/10 text-jade-300'
          : last.payout === last.bet
            ? 'border-white/15 bg-white/5 text-white/70'
            : 'border-ruby-500/40 bg-ruby-500/10 text-ruby-300'
      )}
    >
      {last.detailAr}
      <span className="ms-2 text-xs font-normal opacity-80">
        ({last.payout > 0 ? `+${fmt(last.payout)}` : '0'} نقطة)
      </span>
    </div>
  );
}

/* ------------------------------- SLOTS ------------------------------- */

const REEL_SYMBOLS = ['💎', '👑', '🔥', '⭐', '🍒', '🍋'];

function Slots({ bet, busy, onPlay, last }: { bet: number; busy: boolean; onPlay: (p: Record<string, unknown>) => Promise<PlayRes | null>; last: PlayRes | null }) {
  const [spinning, setSpinning] = useState(false);
  const [display, setDisplay] = useState<string[]>(['🍒', '⭐', '🔥']);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  async function spin() {
    if (busy || spinning) return;
    setSpinning(true);
    timer.current = setInterval(() => {
      setDisplay([0, 1, 2].map(() => REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)]));
    }, 70);
    const r = await onPlay({});
    setTimeout(() => {
      if (timer.current) clearInterval(timer.current);
      if (r) {
        const syms = (r.outcome.symbols as string[]) || display;
        setDisplay(syms);
      }
      setSpinning(false);
    }, 700);
  }

  return (
    <div>
      <div className="rounded-3xl border border-fuchsia-400/25 bg-gradient-to-b from-fuchsia-500/10 via-violet-500/5 to-transparent p-4">
        <div className="grid grid-cols-3 gap-3">
          {display.map((s, i) => (
            <div
              key={i}
              className={cn(
                'grid aspect-[3/4] place-items-center rounded-2xl border border-white/10 bg-black/50 text-5xl shadow-inner sm:text-6xl',
                spinning && 'animate-reel-spin'
              )}
            >
              {s}
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between text-[11px] text-white/50">
          <span>RTP ≈ 95%</span>
          <span>أعلى فوز 60×</span>
        </div>
      </div>
      <button onClick={spin} disabled={busy || spinning} className="btn-gold mt-4 w-full text-base">
        {spinning ? 'بتلف…' : `لف بـ ${fmt(bet)} نقطة`}
      </button>
      <ResultBanner last={last} />
      <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {[
          ['💎💎💎', '60×'],
          ['👑👑👑', '30×'],
          ['🔥🔥🔥', '15×'],
          ['⭐⭐⭐', '8×'],
          ['🍒🍒🍒', '5×'],
          ['🍋🍋🍋', '3×'],
          ['أي زوج', '1.4×']
        ].map(([a, b]) => (
          <div key={a} className="paytable-cell">
            <span>{a}</span>
            <span className="font-bold text-gold-300">{b}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ ROULETTE ------------------------------ */

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

function Roulette({ busy, onPlay, last }: { busy: boolean; onPlay: (p: Record<string, unknown>) => Promise<PlayRes | null>; last: PlayRes | null }) {
  const [betType, setBetType] = useState('red');
  const [number, setNumber] = useState(7);
  const winning = last?.outcome.number as number | undefined;

  const outside: { key: string; label: string; pay: string }[] = [
    { key: 'red', label: 'أحمر', pay: '2×' },
    { key: 'black', label: 'أسود', pay: '2×' },
    { key: 'even', label: 'زوجي', pay: '2×' },
    { key: 'odd', label: 'فردي', pay: '2×' },
    { key: 'low', label: '1–18', pay: '2×' },
    { key: 'high', label: '19–36', pay: '2×' },
    { key: 'dozen1', label: '1st 12', pay: '3×' },
    { key: 'dozen2', label: '2nd 12', pay: '3×' },
    { key: 'dozen3', label: '3rd 12', pay: '3×' },
    { key: 'straight', label: 'رقم مباشر', pay: '36×' }
  ];

  return (
    <div>
      <div className="casino-table">
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase tracking-widest text-emerald-200/70">European wheel · 37</p>
          <span className="chip-gold text-[10px]">RTP 97.3%</span>
        </div>
        <div className="mt-3 grid place-items-center">
          <div
            className={cn(
              'grid h-24 w-24 place-items-center rounded-full border-4 border-white/15 text-3xl font-black shadow-2xl transition',
              winning === undefined
                ? 'bg-black/40 text-white/40'
                : winning === 0
                  ? 'bg-jade-600 text-white'
                  : RED.has(winning)
                    ? 'bg-ruby-600 text-white'
                    : 'bg-ink-900 text-white'
            )}
          >
            {winning ?? '—'}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        {outside.map((o) => (
          <button
            key={o.key}
            onClick={() => setBetType(o.key)}
            className={cn('chip-btn justify-between', betType === o.key && 'chip-btn-active')}
          >
            <span>{o.label}</span>
            <span className="text-[10px] opacity-60">{o.pay}</span>
          </button>
        ))}
      </div>

      {betType === 'straight' && (
        <div className="mt-3 grid grid-cols-7 gap-1 sm:grid-cols-10">
          {Array.from({ length: 37 }, (_, n) => (
            <button
              key={n}
              onClick={() => setNumber(n)}
              className={cn(
                'grid h-8 place-items-center rounded-md text-[11px] font-bold transition',
                n === 0
                  ? 'bg-jade-600/80 text-white'
                  : RED.has(n)
                    ? 'bg-ruby-600/80 text-white'
                    : 'bg-ink-800 text-white/80',
                number === n && 'ring-2 ring-gold-300'
              )}
            >
              {n}
            </button>
          ))}
        </div>
      )}

      <button
        onClick={() => onPlay({ betType, number })}
        disabled={busy}
        className="btn-gold mt-4 w-full"
      >
        {busy ? 'بيدور…' : 'ارمي الكورة'}
      </button>
      <ResultBanner last={last} />
    </div>
  );
}

/* -------------------------------- DICE -------------------------------- */

function Dice({ busy, onPlay, last }: { busy: boolean; onPlay: (p: Record<string, unknown>) => Promise<PlayRes | null>; last: PlayRes | null }) {
  const [target, setTarget] = useState(50);
  const [direction, setDirection] = useState<'over' | 'under'>('over');
  const roll = last?.outcome.roll as number | undefined;

  const chance = direction === 'over' ? (99.99 - target) / 100 : target / 100;
  const multiplier = Math.round((0.99 / chance) * 100) / 100;

  return (
    <div>
      <div className="rounded-3xl border border-emerald-400/25 bg-gradient-to-b from-emerald-500/10 to-transparent p-5 text-center">
        <p className="text-[11px] uppercase tracking-widest text-emerald-200/70">Roll</p>
        <p className="font-display text-5xl font-black text-white">{roll !== undefined ? roll.toFixed(2) : '—'}</p>
        <div className="relative mx-auto mt-4 h-3 w-full max-w-md overflow-hidden rounded-full bg-black/50">
          <div
            className={cn('absolute inset-y-0', direction === 'over' ? 'bg-jade-500/60' : 'bg-ruby-500/60')}
            style={
              direction === 'over'
                ? { left: `${target}%`, right: 0 }
                : { left: 0, width: `${target}%` }
            }
          />
          <div className="absolute inset-y-0 w-0.5 bg-gold-300" style={{ left: `${target}%` }} />
          {roll !== undefined && <div className="absolute -top-1 h-5 w-1 rounded bg-white" style={{ left: `${roll}%` }} />}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button onClick={() => setDirection('under')} className={cn('chip-btn flex-1', direction === 'under' && 'chip-btn-active')}>
          أقل من {target}
        </button>
        <button onClick={() => setDirection('over')} className={cn('chip-btn flex-1', direction === 'over' && 'chip-btn-active')}>
          أكبر من {target}
        </button>
      </div>

      <input
        type="range"
        min={2}
        max={98}
        value={target}
        onChange={(e) => setTarget(Number(e.target.value))}
        className="mt-4 w-full accent-gold-400"
      />

      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
        <div className="casino-stat">
          <p className="text-white/45">فرصة الفوز</p>
          <p className="font-bold text-white">{(chance * 100).toFixed(2)}%</p>
        </div>
        <div className="casino-stat">
          <p className="text-white/45">المضاعف</p>
          <p className="font-bold text-gold-300">{multiplier}×</p>
        </div>
      </div>

      <button onClick={() => onPlay({ target, direction })} disabled={busy} className="btn-gold mt-4 w-full">
        {busy ? 'بيرمي…' : 'ارمي النرد'}
      </button>
      <ResultBanner last={last} />
    </div>
  );
}

/* -------------------------------- CRASH -------------------------------- */

function Crash({ busy, onPlay, last }: { busy: boolean; onPlay: (p: Record<string, unknown>) => Promise<PlayRes | null>; last: PlayRes | null }) {
  const [target, setTarget] = useState(2);
  const [flying, setFlying] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle');
  const raf = useRef<number | null>(null);

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  async function launch() {
    if (busy) return;
    setPhase('run');
    setFlying(1);
    const started = performance.now();
    const tick = () => {
      const t = (performance.now() - started) / 1000;
      setFlying(1 + t * 1.6);
      if (phase === 'run') raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    const r = await onPlay({ autoCashout: target });
    if (raf.current) cancelAnimationFrame(raf.current);
    const crashPoint = (r?.outcome.crashPoint as number) ?? 1;
    setFlying(crashPoint);
    setPhase('done');
    setTimeout(() => setPhase('idle'), 1600);
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl border border-sapphire-400/25 bg-gradient-to-b from-sapphire-500/15 via-indigo-500/5 to-transparent p-6 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_100%,rgba(37,99,235,0.35),transparent)]" />
        <p className="relative text-[11px] uppercase tracking-widest text-sapphire-200/70">Multiplier</p>
        <p
          className={cn(
            'relative font-display text-6xl font-black transition',
            phase === 'done' && (last?.multiplier ?? 0) > 0 ? 'text-jade-300' : phase === 'done' ? 'text-ruby-400' : 'text-white'
          )}
        >
          {phase === 'idle' ? '1.00' : flying.toFixed(2)}×
        </p>
        <div className="relative mx-auto mt-4 h-24 w-full max-w-sm overflow-hidden rounded-xl bg-black/40">
          <div
            className="absolute bottom-0 w-1 rounded bg-gradient-to-t from-sapphire-500 to-neon-cyan transition-all"
            style={{ left: '50%', height: `${Math.min(100, (flying / 10) * 100)}%` }}
          />
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-2xl">🚀</span>
        </div>
      </div>

      <div className="mt-4">
        <label className="label">اسحب تلقائيًا عند</label>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={1.01}
            max={20}
            step={0.01}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="w-full accent-gold-400"
          />
          <span className="w-16 text-center font-bold text-gold-300">{target.toFixed(2)}×</span>
        </div>
      </div>

      <button onClick={launch} disabled={busy || phase === 'run'} className="btn-gold mt-4 w-full">
        {phase === 'run' ? 'الطيران…' : 'أطلق الصاروخ'}
      </button>
      <ResultBanner last={last} />
    </div>
  );
}

/* -------------------------------- PLINKO -------------------------------- */

const PLINKO: Record<number, number[]> = {
  8: [9, 2.5, 1.35, 0.75, 0.35, 0.75, 1.35, 2.5, 9],
  12: [34, 9.8, 4.3, 2.15, 1.08, 0.52, 0.25, 0.52, 1.08, 2.15, 4.3, 9.8, 34],
  16: [100, 40, 16, 7, 3.5, 1.6, 0.8, 0.4, 0.2, 0.4, 0.8, 1.6, 3.5, 7, 16, 40, 100]
};

function Plinko({ busy, onPlay, last }: { busy: boolean; onPlay: (p: Record<string, unknown>) => Promise<PlayRes | null>; last: PlayRes | null }) {
  const [rows, setRows] = useState<8 | 12 | 16>(12);
  const [ball, setBall] = useState<{ bucket: number; key: number } | null>(null);
  const table = PLINKO[rows];
  const bucket = last?.outcome.bucket as number | undefined;

  async function drop() {
    const r = await onPlay({ rows });
    if (r) setBall({ bucket: r.outcome.bucket as number, key: Date.now() });
  }

  return (
    <div>
      <div className="flex items-center justify-center gap-2">
        {[8, 12, 16].map((n) => (
          <button key={n} onClick={() => setRows(n as 8 | 12 | 16)} className={cn('chip-btn', rows === n && 'chip-btn-active')}>
            {n} صف
          </button>
        ))}
      </div>

      <div className="relative mt-4 overflow-hidden rounded-3xl border border-violet-400/20 bg-black/40 p-3">
        <div className="space-y-1">
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="flex justify-center gap-1">
              {Array.from({ length: row + 1 }, (_, i) => (
                <span key={i} className="h-1.5 w-1.5 rounded-full bg-white/25" />
              ))}
            </div>
          ))}
        </div>
        {ball && (
          <span
            key={ball.key}
            className="absolute top-2 animate-ball-drop text-lg"
            style={{ left: `calc(${(ball.bucket / (table.length - 1)) * 100}% - 8px)` }}
          >
            🟡
          </span>
        )}
        <div className="mt-3 flex gap-0.5">
          {table.map((m, i) => (
            <div
              key={i}
              className={cn(
                'flex-1 rounded-md py-1.5 text-center text-[9px] font-bold transition sm:text-[10px]',
                bucket === i ? 'bg-gold-500/40 text-white ring-1 ring-gold-300' : 'bg-white/[0.06] text-white/60'
              )}
            >
              {m}×
            </div>
          ))}
        </div>
      </div>

      <button onClick={drop} disabled={busy} className="btn-gold mt-4 w-full">
        {busy ? 'بينزل…' : 'أسقط الكرة'}
      </button>
      <ResultBanner last={last} />
    </div>
  );
}

/* ------------------------------ BLACKJACK ------------------------------ */

function PlayingCard({ card, hidden }: { card?: Card; hidden?: boolean }) {
  if (hidden || !card) {
    return (
      <div className="grid h-24 w-16 place-items-center rounded-xl border border-white/15 bg-gradient-to-br from-indigo-700 to-indigo-950 text-2xl text-white/40 shadow-lg">
        ✦
      </div>
    );
  }
  const c = cardText(card);
  return (
    <div className="flex h-24 w-16 flex-col justify-between rounded-xl border border-white/20 bg-white px-1.5 py-1 text-ink-950 shadow-lg">
      <span className={cn('text-sm font-black leading-none', c.red && 'text-ruby-600')}>{c.rank}</span>
      <span className={cn('text-center text-2xl leading-none', c.red && 'text-ruby-600')}>{c.suit}</span>
      <span className={cn('self-end text-sm font-black leading-none', c.red && 'text-ruby-600')}>{c.rank}</span>
    </div>
  );
}

function Blackjack({
  bet,
  busy,
  setBusy,
  onBalance,
  balance,
  onError
}: {
  bet: number;
  busy: boolean;
  setBusy: (v: boolean) => void;
  onBalance: (v: number) => void;
  balance: number;
  onError: (v: string) => void;
}) {
  const [round, setRound] = useState<BjState | null>(null);
  const [detail, setDetail] = useState('');

  async function call(action: 'deal' | 'hit' | 'stand' | 'double') {
    setBusy(true);
    onError('');
    try {
      const r = await api<BjState>('/api/casino/blackjack', {
        method: 'POST',
        json: action === 'deal' ? { action, bet } : { action, betId: round?.betId }
      });
      setRound(r);
      onBalance(r.balance);
      setDetail(r.detailAr);
    } catch (e) {
      onError(e instanceof ApiClientError ? e.message : 'تعذّر تنفيذ الحركة');
    } finally {
      setBusy(false);
    }
  }

  const player = round?.state?.player ?? [];
  const dealer = round?.state?.dealer ?? [];
  const done = round?.done ?? false;

  return (
    <div>
      <div className="casino-table">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-emerald-200/70">
          <span>Dealer</span>
          <span>{dealer.length ? handTotal(dealer) : '—'}</span>
        </div>
        <div className="mt-2 flex gap-2">
          {dealer.map((c, i) => (
            <PlayingCard key={i} card={c} hidden={!done && i === 1} />
          ))}
          {dealer.length === 0 && <PlayingCard />}
        </div>

        <div className="my-4 h-px bg-white/10" />

        <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-emerald-200/70">
          <span>You</span>
          <span>{player.length ? handTotal(player) : '—'}</span>
        </div>
        <div className="mt-2 flex gap-2">
          {player.map((c, i) => (
            <PlayingCard key={i} card={c} />
          ))}
          {player.length === 0 && <PlayingCard />}
        </div>
      </div>

      {detail && (
        <p
          className={cn(
            'mt-3 rounded-xl border px-3 py-2 text-center text-sm font-bold',
            done && (round?.payout ?? 0) > (round?.bet ?? 0)
              ? 'border-jade-400/40 bg-jade-500/10 text-jade-300'
              : done
                ? 'border-ruby-500/40 bg-ruby-500/10 text-ruby-300'
                : 'border-white/15 bg-white/5 text-white/70'
          )}
        >
          {detail}
        </p>
      )}

      {!round || done ? (
        <button onClick={() => call('deal')} disabled={busy || balance < bet} className="btn-gold mt-4 w-full">
          {busy ? 'بيوزّع…' : `وزّع — ${fmt(bet)} نقطة`}
        </button>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button onClick={() => call('hit')} disabled={busy} className="btn-gold">
            اضرب
          </button>
          <button onClick={() => call('stand')} disabled={busy} className="btn-ghost">
            قف
          </button>
          <button
            onClick={() => call('double')}
            disabled={busy || player.length !== 2 || balance < (round?.state?.bet ?? bet)}
            className="btn-ghost"
          >
            ضاعف
          </button>
        </div>
      )}

      <p className="mt-3 text-[10px] text-white/35">
        بلاك جاك ٣:٢ · الموزع يقف على ١٧ · المضاعفة في أول دورين فقط · ٦ مجموعات بطاقات
      </p>
    </div>
  );
}

/* --------------------------- PROVABLY FAIR --------------------------- */

function ProvablyFair({ seedHash, clientSeed }: { seedHash: string; clientSeed: string }) {
  const [open, setOpen] = useState(false);
  const [seed, setSeed] = useState<{ serverSeed?: string; previousSeed?: string | null } | null>(null);
  const [custom, setCustom] = useState(clientSeed);
  const [msg, setMsg] = useState('');

  async function rotate() {
    try {
      const r = await api<{ serverSeed: string; previousSeed: string | null }>('/api/casino/seed', {
        method: 'POST',
        json: { action: 'rotate' }
      });
      setSeed(r);
      setMsg('تم توليد بذرة جديدة — البذرة القديمة ظاهرة للمراجعة.');
    } catch {
      setMsg('تعذّر تدوير البذرة.');
    }
  }

  async function saveClient() {
    try {
      await api('/api/casino/seed', { method: 'POST', json: { action: 'client', clientSeed: custom } });
      setMsg('تم حفظ البذرة الخاصة بك.');
    } catch {
      setMsg('تعذّر حفظ البذرة.');
    }
  }

  return (
    <div className="casino-card p-4">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">العدالة القابلة للتحقق</h2>
        <span className="text-white/40">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2 text-[11px] text-white/55">
          <div>
            <p className="text-white/35">هاش بذرة الخادم</p>
            <p className="break-all font-mono text-[10px] text-gold-200/80">{seedHash}</p>
          </div>
          <div>
            <p className="text-white/35">بذرتك</p>
            <div className="mt-1 flex gap-1">
              <input value={custom} onChange={(e) => setCustom(e.target.value)} className="input !py-1.5 !text-[11px]" />
              <button onClick={saveClient} className="chip-btn">حفظ</button>
            </div>
          </div>
          <button onClick={rotate} className="chip-btn w-full">تدوير بذرة الخادم</button>
          {seed?.previousSeed && (
            <p className="break-all font-mono text-[10px] text-jade-300/70">السابقة: {seed.previousSeed}</p>
          )}
          {msg && <p className="text-gold-200">{msg}</p>}
          <p className="text-white/30">
            كل جولة تُحسب من HMAC-SHA256(serverSeed, clientSeed:nonce). بعد تدوير البذرة تقدر تعيد حساب كل النتائج.
          </p>
        </div>
      )}
    </div>
  );
}
