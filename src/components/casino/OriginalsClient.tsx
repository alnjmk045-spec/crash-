'use client';

import PlayingCardFx, { type FxCard } from './PlayingCardFx';
import { sfx } from '@/lib/sfx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError, fmt } from '@/lib/client';
import { cn } from '@/lib/utils';
import type { GameEntry } from '@/lib/games/registry';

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

type HistoryRow = { id: string; label: string; win: boolean; amount: number; at: string };

const WHEEL_SEGMENTS = [
  0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 5, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 10,
  0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 20, 0, 1.5, 0, 2, 0, 50
];

const T = {
  ar: {
    rules: 'القواعد',
    tutorial: 'الشرح',
    history: 'سجل الجولات',
    sound: 'الصوت',
    anim: 'الحركة',
    bet: 'الرهان',
    all: 'الكل',
    play: 'العب',
    playing: 'جارٍ…',
    balance: 'رصيدك',
    fair: 'نتائج محسوبة على الخادم ببذرة عادلة',
    empty: 'لا جولات بعد — ابدأ اللعب.',
    pickMines: 'عدد الألغام',
    tiles: 'اختر المربعات',
    picks: 'المختار',
    multiplier: 'المضاعف',
    spin: 'أدر العجلة',
    pickNumbers: 'اختر حتى 10 أرقام',
    betPlayer: 'اللاعب',
    betBanker: 'البنك',
    betTie: 'تعادل',
    small: 'صغير (4–10)',
    big: 'كبير (11–17)',
    triple: 'ثلاثي متطابق',
    total: 'مجموع محدد',
    red: 'أحمر',
    black: 'أسود',
    even: 'زوجي',
    odd: 'فردي',
    low: 'منخفض',
    high: 'مرتفع',
    straight: 'رقم مباشر',
    win: 'فوز',
    over: 'أكبر من',
    under: 'أصغر من',
    double: 'زوجي متطابق',
    call: 'مواصلة',
    fold: 'انسحاب',
    exact: 'رقم محدد',
    parity: 'زوجي/فردي',
    color: 'لون',
    combo: 'مزيج 4×',
    yourHand: 'يدك',
    houseHand: 'يد البنك',
    board: 'الأوراق المشتركة',
    result: 'النتيجة',
    demo: 'وضع تجريبي — الرهان بالنقاط فقط',
    error: 'تعذّر تنفيذ الجولة'
  },
  en: {
    rules: 'Rules',
    tutorial: 'Tutorial',
    history: 'Round history',
    sound: 'Sound',
    anim: 'Animation',
    bet: 'Stake',
    all: 'All in',
    play: 'Play',
    playing: 'Playing…',
    balance: 'Balance',
    fair: 'Server-computed outcomes from a provably-fair seed',
    empty: 'No rounds yet — start playing.',
    pickMines: 'Mines',
    tiles: 'Pick tiles',
    picks: 'Picked',
    multiplier: 'Multiplier',
    spin: 'Spin the wheel',
    pickNumbers: 'Pick up to 10 numbers',
    betPlayer: 'Player',
    betBanker: 'Banker',
    betTie: 'Tie',
    small: 'Small (4–10)',
    big: 'Big (11–17)',
    triple: 'Triple',
    total: 'Exact total',
    red: 'Red',
    black: 'Black',
    even: 'Even',
    odd: 'Odd',
    low: 'Low',
    high: 'High',
    straight: 'Straight number',
    win: 'Win',
    over: 'Over',
    under: 'Under',
    double: 'Double',
    call: 'Call',
    fold: 'Fold',
    exact: 'Exact number',
    parity: 'Parity',
    color: 'Colour',
    combo: 'Combo 4x',
    yourHand: 'Your hand',
    houseHand: 'House hand',
    board: 'Community cards',
    result: 'Result',
    demo: 'Demo mode — points wagering only',
    error: 'Could not run the round'
  }
} as const;

/** Routes the old beep calls to the shared sound engine. */
function beep(enabled: boolean, freq = 520, _ms = 90) {
  void _ms;
  if (!enabled) return;
  if (freq >= 600) sfx.win(3);
  else if (freq >= 220) sfx.lose();
  else sfx.chip();
}

function parseCard(c: string): FxCard {
  const suit = c.slice(-1).toLowerCase();
  const rank = c.slice(0, -1).toUpperCase();
  const r = rank === 'A' ? 1 : rank === 'J' ? 11 : rank === 'Q' ? 12 : rank === 'K' ? 13 : rank === 'T' ? 10 : Number(rank) || 1;
  return { r, s: suit === 's' ? 0 : suit === 'h' ? 1 : suit === 'd' ? 2 : 3 };
}

import { AmericanWheel } from './AmericanWheel';

export function OriginalsClient({
  game,
  initialBalance,
  limits,
  seedHash,
  clientSeed,
  lang
}: {
  game: GameEntry;
  initialBalance: number;
  limits: Limits;
  seedHash: string;
  clientSeed: string;
  lang: 'ar' | 'en';
}) {
  const t = T[lang];
  const isAr = lang === 'ar';
  const kind = game.casinoKind ?? '';

  const [balance, setBalance] = useState(initialBalance);
  const [bet, setBet] = useState(Math.max(limits.minBet, 50));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [last, setLast] = useState<PlayRes | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [tab, setTab] = useState<'play' | 'rules' | 'tutorial'>('play');
  const [sound, setSound] = useState(true);
  const [anim, setAnim] = useState(true);

  // per-game local state
  const [mineCount, setMineCount] = useState(3);
  const [tiles, setTiles] = useState<number[]>([]);
  const [kenoPicks, setKenoPicks] = useState<number[]>([]);
  const [baccaratBet, setBaccaratBet] = useState<'player' | 'banker' | 'tie'>('player');
  const [sicboBet, setSicboBet] = useState<'small' | 'big' | 'triple' | 'total'>('small');
  const [sicboTotal, setSicboTotal] = useState(10);
  const [rouletteBet, setRouletteBet] = useState<'red' | 'black' | 'even' | 'odd' | 'low' | 'high' | 'straight'>('red');
  const [rouletteNumber, setRouletteNumber] = useState(7);
  const [diceBet, setDiceBet] = useState<'win' | 'over' | 'under' | 'double'>('win');
  const [diceTarget, setDiceTarget] = useState(7);
  const [numBet, setNumBet] = useState<'exact' | 'parity' | 'color' | 'combo'>('exact');
  const [numPick, setNumPick] = useState(7);
  const [numCombo, setNumCombo] = useState<'even-red' | 'odd-black' | 'even-black' | 'odd-red'>('even-red');
  const [pokerBet, setPokerBet] = useState<'call' | 'fold'>('call');
  const [spinning, setSpinning] = useState(false);
  // A board that has a spin to finish holds its result until the spin is over,
  // so the number the server drew is never printed before the animation lands.
  const [revealing, setRevealing] = useState(false);
  const [flicker, setFlicker] = useState(0);
  const [spinKey, setSpinKey] = useState(0);
  // The outcome of a bet whose reveal is still running, and how many of its
  // cells have been turned over so far.
  const [pendingOutcome, setPendingOutcome] = useState<Record<string, unknown> | null>(null);
  const [revealCount, setRevealCount] = useState(0);

  useEffect(() => {
    setSound(localStorage.getItem('fortress_sound') !== 'off');
    setAnim(localStorage.getItem('fortress_anim') !== 'off');
  }, []);

  const toggleSound = () => {
    setSound((s) => {
      localStorage.setItem('fortress_sound', s ? 'off' : 'on');
      return !s;
    });
  };
  const toggleAnim = () => {
    setAnim((a) => {
      localStorage.setItem('fortress_anim', a ? 'off' : 'on');
      return !a;
    });
  };

  const play = useCallback(
    async (params: Record<string, unknown>, holdMs = 0) => {
      setBusy(true);
      setError('');
      try {
        const r = await api<PlayRes>('/api/casino/bet', { method: 'POST', json: { game: kind, bet, params, requestId: crypto.randomUUID() } });
        // The stake is already settled, so the balance moves at once. Only the
        // display of the outcome waits for the spin.
        setBalance(r.balance);
        const commit = () => {
          setLast(r);
          beep(sound, r.payout > r.bet ? 720 : 240, 120);
          setHistory((h) =>
            [
              {
                id: r.betId,
                label: `${r.multiplier}×`,
                win: r.payout > r.bet,
                amount: r.payout - r.bet,
                at: new Date().toISOString()
              },
              ...h
            ].slice(0, 12)
          );
        };
        // A negative hold means: work it out from the outcome itself. Mines
        // reveals a variable number of cells, so the hold has to follow it.
        const hold =
          holdMs < 0
            ? 400 + ((((r.outcome ?? {}) as Record<string, unknown>).revealed as number[] | undefined)?.length ?? 0) * 120
            : holdMs;
        if (hold > 0) {
          setSpinKey((k) => k + 1);
          setPendingOutcome((r.outcome ?? {}) as Record<string, unknown>);
          setRevealCount(0);
          setRevealing(true);
          window.setTimeout(() => {
            setRevealing(false);
            setPendingOutcome(null);
            commit();
          }, hold);
        } else {
          commit();
        }
        return r;
      } catch (e) {
        setError(e instanceof ApiClientError ? e.message : t.error);
        beep(sound, 180, 160);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [bet, kind, sound, t.error]
  );

  const quick = useMemo(
    () => [limits.minBet, 50, 100, 250, 500, 1000].filter((v, i, a) => v <= limits.maxBet && a.indexOf(v) === i),
    [limits.minBet, limits.maxBet]
  );

  const outcome = (last?.outcome ?? {}) as Record<string, unknown>;

  useEffect(() => {
    if (!revealing) return;
    const id = window.setInterval(() => setFlicker(Math.floor(Math.random() * 37)), 70);
    return () => window.clearInterval(id);
  }, [revealing]);

  // Mines turn their cells over one at a time, so the reveal is read rather
  // than delivered in one frame.
  useEffect(() => {
    if (!revealing) return;
    const total = ((pendingOutcome?.revealed as number[] | undefined) ?? []).length;
    if (total === 0) return;
    const id = window.setInterval(() => {
      setRevealCount((n) => {
        if (n + 1 >= total) window.clearInterval(id);
        return Math.min(total, n + 1);
      });
    }, 120);
    return () => window.clearInterval(id);
  }, [revealing, pendingOutcome]);

  /* ---------------------------- game boards ---------------------------- */

  function MinesBoard() {
    const view = revealing && pendingOutcome ? pendingOutcome : outcome;
    const allRevealed = (view.revealed as number[] | undefined) ?? [];
    const revealed = revealing ? allRevealed.slice(0, revealCount) : allRevealed;
    const minePositions = (view.mines as number[] | undefined) ?? [];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-white/50">{t.pickMines}</span>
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
        <div className="mx-auto grid w-full max-w-[520px] grid-cols-5 gap-2">
          {Array.from({ length: 25 }, (_, i) => {
            const picked = tiles.includes(i);
            const isMine = minePositions.includes(i);
            const shown = revealed.includes(i);
            return (
              <button
                key={i}
                type="button"
                onClick={() => setTiles((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
                className={cn(
                  'grid aspect-square place-items-center rounded-xl border text-lg transition',
                  picked
                    ? 'border-gold-400/60 bg-gold-500/20 text-gold-200'
                    : 'border-white/10 bg-black/40 text-white/30 hover:border-white/25',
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
          {t.picks}: {tiles.length} · {t.multiplier}: {revealing ? '…' : (last?.multiplier ?? '—')}×
        </p>
        <button
          type="button"
          disabled={busy || tiles.length === 0}
          onClick={() => {
            void play({ mines: mineCount, picks: tiles }, -1);
            setTiles([]);
          }}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  function WheelBoard() {
    return (
      <div className="space-y-4">
        <div className="relative mx-auto aspect-square w-full max-w-[min(78vw,680px)]">
          <div
            className={cn(
              'h-full w-full rounded-full border-4 border-gold/40',
              anim && spinning && 'transition-transform duration-[2200ms] ease-out'
            )}
            style={{
              transform: anim && last ? `rotate(${(Number(outcome.index ?? 0) * 360) / WHEEL_SEGMENTS.length + 720}deg)` : 'rotate(0deg)',
              background: `conic-gradient(${WHEEL_SEGMENTS.map((v, i) => {
                const a = (i / WHEEL_SEGMENTS.length) * 100;
                const b = ((i + 1) / WHEEL_SEGMENTS.length) * 100;
                const color = v === 0 ? '#2a2a2a' : v >= 20 ? '#D4AF37' : v >= 5 ? '#c98a4b' : '#3f3620';
                return `${color} ${a}% ${b}%`;
              }).join(',')})`
            }}
          >
            <div className="absolute inset-[38%] grid place-items-center rounded-full bg-black text-center">
              <span className="text-lg font-black text-gold">{last ? `${last.multiplier}×` : '★'}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setSpinning(true);
            void play({}, 2200);
            window.setTimeout(() => setSpinning(false), 2200);
          }}
          className="w-full rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.spin}
        </button>
      </div>
    );
  }

  function KenoBoard() {
    const drawn = (outcome.drawn as number[] | undefined) ?? [];
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 80 }, (_, i) => i + 1).map((n) => {
            const picked = kenoPicks.includes(n);
            const hit = drawn.includes(n);
            return (
              <button
                key={n}
                type="button"
                onClick={() =>
                  setKenoPicks((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length >= 10 ? p : [...p, n]))
                }
                className={cn(
                  'grid aspect-square place-items-center rounded-md text-[10px] font-semibold transition',
                  hit
                    ? 'bg-gold text-black'
                    : picked
                      ? 'bg-gold/25 text-gold ring-1 ring-gold/50'
                      : 'bg-black/40 text-white/40 hover:bg-white/10'
                )}
              >
                {n}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-white/40">
          {t.picks}: {kenoPicks.length}/10 · {t.multiplier}: {last?.multiplier ?? '—'}×
        </p>
        <button
          type="button"
          disabled={busy || kenoPicks.length === 0}
          onClick={() => void play({ picks: kenoPicks })}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  function Cards({ cards, hidden }: { cards?: string[]; hidden?: boolean }) {
    if (!cards || cards.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-2">
        {cards.map((c, i) => (
          <PlayingCardFx key={`${c}-${i}`} card={parseCard(c)} faceDown={!!hidden} index={i} sound={sound} />
        ))}
      </div>
    );
  }

  function BaccaratBoard() {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(['player', 'banker', 'tie'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBaccaratBet(b)}
              className={cn('bet-chip', baccaratBet === b && 'ring-1 ring-gold-300')}
            >
              {b === 'player' ? t.betPlayer : b === 'banker' ? t.betBanker : t.betTie}
            </button>
          ))}
        </div>
        {last ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/30 p-3">
              <p className="mb-2 text-[11px] text-white/45">
                {t.betPlayer} — {String(outcome.playerTotal ?? '')}
              </p>
              <Cards cards={outcome.player as string[]} />
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-3">
              <p className="mb-2 text-[11px] text-white/45">
                {t.betBanker} — {String(outcome.bankerTotal ?? '')}
              </p>
              <Cards cards={outcome.banker as string[]} />
            </div>
          </div>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ bet: baccaratBet })}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  function SicBoBoard() {
    const dice = (outcome.dice as number[] | undefined) ?? [];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(['small', 'big', 'triple', 'total'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setSicboBet(b)}
              className={cn('bet-chip', sicboBet === b && 'ring-1 ring-gold-300')}
            >
              {b === 'small' ? t.small : b === 'big' ? t.big : b === 'triple' ? t.triple : t.total}
            </button>
          ))}
          {sicboBet === 'total' ? (
            <select
              value={sicboTotal}
              onChange={(e) => setSicboTotal(Number(e.target.value))}
              className="rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
            >
              {Array.from({ length: 14 }, (_, i) => i + 4).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        {dice.length > 0 ? (
          <div className="flex gap-3">
            {dice.map((d, i) => (
              <span
                key={i}
                className={cn(
                  'grid h-14 w-14 place-items-center rounded-xl border border-white/20 bg-white text-2xl font-black text-black',
                  anim && 'transition-transform'
                )}
              >
                {d}
              </span>
            ))}
            <span className="grid place-items-center text-sm text-white/60">
              = {dice.reduce((a, b) => a + b, 0)}
            </span>
          </div>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ bet: sicboBet, totalPick: sicboTotal })}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  function AmericanRouletteBoard() {
    const n = revealing ? flicker : (outcome.number as number | undefined);
    return (
      <div className="space-y-4">
        <AmericanWheel result={revealing ? undefined : (outcome.number as number | undefined)} spinning={revealing} spinKey={spinKey} />
        <div className="flex flex-wrap gap-2">
          {(['red', 'black', 'even', 'odd', 'low', 'high', 'straight'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setRouletteBet(b)}
              className={cn('bet-chip', rouletteBet === b && 'ring-1 ring-gold-300')}
            >
              {b === 'red'
                ? t.red
                : b === 'black'
                  ? t.black
                  : b === 'even'
                    ? t.even
                    : b === 'odd'
                      ? t.odd
                      : b === 'low'
                        ? t.low
                        : b === 'high'
                          ? t.high
                          : t.straight}
            </button>
          ))}
          {rouletteBet === 'straight' ? (
            <input
              type="number"
              min={0}
              max={37}
              value={rouletteNumber}
              onChange={(e) => setRouletteNumber(Math.max(0, Math.min(37, Number(e.target.value) || 0)))}
              className="w-16 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
            />
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: 38 }, (_, i) => (
            <span
              key={i}
              className={cn(
                'grid h-7 w-7 place-items-center rounded text-[10px] font-bold',
                n === i
                  ? 'bg-gold text-black'
                  : i === 0 || i === 37
                    ? 'bg-jade-600/40 text-white'
                    : i % 2 === 0
                      ? 'bg-ruby-600/40 text-white'
                      : 'bg-black/60 text-white/60'
              )}
            >
              {i === 37 ? '00' : i}
            </span>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ betType: rouletteBet, number: rouletteNumber }, 5200)}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy || revealing ? t.playing : t.play}
        </button>
      </div>
    );
  }

  function DiceArenaBoard() {
    const p = (outcome.player as number[] | undefined) ?? [];
    const h = (outcome.house as number[] | undefined) ?? [];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(['win', 'over', 'under', 'double'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setDiceBet(b)}
              className={cn('bet-chip', diceBet === b && 'ring-1 ring-gold-300')}
            >
              {b === 'win' ? t.win : b === 'over' ? t.over : b === 'under' ? t.under : t.double}
            </button>
          ))}
          {diceBet === 'over' || diceBet === 'under' ? (
            <input
              type="number"
              min={2}
              max={12}
              value={diceTarget}
              onChange={(e) => setDiceTarget(Math.max(2, Math.min(12, Number(e.target.value) || 7)))}
              className="w-16 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
            />
          ) : null}
        </div>
        {p.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-jade-500/30 bg-jade-500/10 p-3">
              <p className="text-[11px] text-white/50">{t.yourHand}</p>
              <p className="text-xl font-black text-white">
                {p.join(' + ')} = {p.reduce((a, b) => a + b, 0)}
              </p>
            </div>
            <div className="rounded-xl border border-ruby-500/30 bg-ruby-500/10 p-3">
              <p className="text-[11px] text-white/50">{t.houseHand}</p>
              <p className="text-xl font-black text-white">
                {h.join(' + ')} = {h.reduce((a, b) => a + b, 0)}
              </p>
            </div>
          </div>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ bet: diceBet, target: diceTarget })}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  function NumberChallengeBoard() {
    const n = outcome.number as number | undefined;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(['exact', 'parity', 'color', 'combo'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setNumBet(b)}
              className={cn('bet-chip', numBet === b && 'ring-1 ring-gold-300')}
            >
              {b === 'exact' ? t.exact : b === 'parity' ? t.parity : b === 'color' ? t.color : t.combo}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {numBet === 'exact' ? (
            <input
              type="number"
              min={0}
              max={36}
              value={numPick}
              onChange={(e) => setNumPick(Math.max(0, Math.min(36, Number(e.target.value) || 0)))}
              className="w-16 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
            />
          ) : null}
          {numBet === 'combo' ? (
            <select
              value={numCombo}
              onChange={(e) => setNumCombo(e.target.value as typeof numCombo)}
              className="rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
            >
              <option value="even-red">even + red</option>
              <option value="odd-black">odd + black</option>
              <option value="even-black">even + black</option>
              <option value="odd-red">odd + red</option>
            </select>
          ) : null}
          {numBet === 'parity' ? (
            <select
              value={numPick === 1 ? 1 : 0}
              onChange={(e) => setNumPick(Number(e.target.value))}
              className="rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
            >
              <option value={0}>even</option>
              <option value={1}>odd</option>
            </select>
          ) : null}
          {numBet === 'color' ? (
            <select
              value={numPick === 1 ? 1 : 0}
              onChange={(e) => setNumPick(Number(e.target.value))}
              className="rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
            >
              <option value={0}>red</option>
              <option value={1}>black</option>
            </select>
          ) : null}
        </div>
        {n !== undefined ? (
          <div className="grid h-20 w-20 place-items-center rounded-2xl border border-gold/40 bg-gold/10 text-3xl font-black text-gold">
            {n}
          </div>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ bet: numBet, pick: numPick, combo: numCombo })}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  function PokerBoard() {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(['call', 'fold'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setPokerBet(b)}
              className={cn('bet-chip', pokerBet === b && 'ring-1 ring-gold-300')}
            >
              {b === 'call' ? t.call : t.fold}
            </button>
          ))}
        </div>
        {last ? (
          <div className="space-y-3">
            <div>
              <p className="mb-1 text-[11px] text-white/45">
                {t.yourHand} — {String(outcome.playerHand ?? '')}
              </p>
              <Cards cards={outcome.player as string[]} />
            </div>
            <div>
              <p className="mb-1 text-[11px] text-white/45">{t.board}</p>
              <Cards cards={outcome.board as string[]} />
            </div>
            <div>
              <p className="mb-1 text-[11px] text-white/45">
                {t.houseHand} — {String(outcome.houseHand ?? '')}
              </p>
              <Cards cards={outcome.house as string[]} />
            </div>
          </div>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ bet: pokerBet })}
          className="rounded-xl btn-gold px-6 py-2.5 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  const board = () => {
    switch (kind) {
      case 'MINES':
        return <MinesBoard />;
      case 'WHEEL':
        return <WheelBoard />;
      case 'KENO':
        return <KenoBoard />;
      case 'BACCARAT':
        return <BaccaratBoard />;
      case 'SICBO':
        return <SicBoBoard />;
      case 'AMERICAN_ROULETTE':
        return <AmericanRouletteBoard />;
      case 'DICE_ARENA':
        return <DiceArenaBoard />;
      case 'NUMBER_CHALLENGE':
        return <NumberChallengeBoard />;
      case 'TEXAS_HOLDEM':
        return <PokerBoard />;
      default:
        return null;
    }
  };

  const rules = isAr ? game.rulesAr : game.rulesEn;
  const tutorial = isAr ? game.tutorialAr : game.tutorialEn;

  return (
    <div className="casino-stage-layout flex min-h-[calc(100dvh-8rem)] w-full flex-col gap-4">
      <div className="casino-shell order-last sticky bottom-0 z-30 border border-gold-400/20 bg-[#08090df2] shadow-2xl backdrop-blur-xl">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-2xl backdrop-blur">{game.icon}</span>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-white/45">FORTRESS ORIGINALS</p>
              <h1 className="font-display text-xl font-black text-white sm:text-2xl">
                {isAr ? game.titleAr : game.titleEn}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="casino-stat">
              <p className="text-[10px] text-white/45">{t.balance}</p>
              <p className="font-display text-base font-bold text-gold-300">{fmt(balance)} ★</p>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={sound}
              className={cn('bet-chip', sound && 'text-gold-200')}
              title={t.sound}
            >
              {sound ? '🔊' : '🔇'}
            </button>
            <button
              type="button"
              onClick={toggleAnim}
              aria-pressed={anim}
              className={cn('bet-chip', anim && 'text-gold-200')}
              title={t.anim}
            >
              {anim ? '✦' : '◇'}
            </button>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
            <button
              type="button"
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
              aria-label={t.bet}
            />
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10"
              onClick={() => setBet((b) => Math.min(limits.maxBet, Math.floor(b * 2)))}
            >
              +
            </button>
          </div>
          {quick.map((v) => (
            <button key={v} type="button" className={cn('bet-chip', bet === v && 'ring-1 ring-gold-300')} onClick={() => setBet(v)}>
              {fmt(v)}
            </button>
          ))}
          <button type="button" className="bet-chip" onClick={() => setBet(Math.min(limits.maxBet, balance))}>
            {t.all}
          </button>
        </div>

        {error ? (
          <p className="relative mt-3 rounded-xl border border-ruby-500/40 bg-ruby-500/10 px-3 py-2 text-xs text-ruby-300">{error}</p>
        ) : null}
      </div>

      <div className="order-first grid w-full grid-cols-1 gap-4 pb-2">
        <div className="casino-card relative w-full self-start p-4 pb-6 sm:p-7 sm:pb-6">
          <div className="mb-4 flex gap-1 rounded-xl border border-white/10 bg-black/30 p-1 text-xs">
            {(['play', 'rules', 'tutorial'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={cn(
                  'flex-1 rounded-lg px-3 py-1.5 font-semibold transition',
                  tab === k ? 'bg-gold/20 text-gold-200' : 'text-white/50 hover:text-white'
                )}
              >
                {k === 'play' ? t.play : k === 'rules' ? t.rules : t.tutorial}
              </button>
            ))}
          </div>

          {tab === 'play' ? board() : (
            <ol className="space-y-2 text-sm leading-relaxed text-white/65">
              {(tab === 'rules' ? rules : tutorial).map((line, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-gold/60">{i + 1}.</span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          )}

          {last && !revealing ? (
            <div
              className={cn(
                // The result belongs on the board, not under it: pinned to the
                // corner of the play area so it is on screen whatever the board's
                // height or the page's scroll position.
                'pointer-events-none absolute end-3 top-16 z-20 max-w-[280px] rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur',
                last.payout > last.bet
                  ? 'border-jade-500/40 bg-jade-500/10 text-jade-200'
                  : 'border-white/10 bg-black/30 text-white/60'
              )}
            >
              <p className="font-semibold">{isAr ? last.detailAr : last.detailEn}</p>
              <p className="mt-1 text-xs opacity-70">
                {last.multiplier}× · {last.payout > 0 ? `+${fmt(last.payout)}` : '0'} ★
              </p>
            </div>
          ) : null}
        </div>

        <aside className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="casino-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">{t.history}</h2>
            <div className="mt-3 space-y-1.5">
              {history.length === 0 ? <p className="text-[11px] text-white/35">{t.empty}</p> : null}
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

          <div className="casino-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">عادل وقابل للتحقق</h2>
            <p className="mt-2 break-all font-mono text-[10px] text-white/40">{seedHash.slice(0, 32)}…</p>
            <p className="mt-1 break-all font-mono text-[10px] text-white/40">{clientSeed}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">{t.fair}</p>
          </div>

          <div className="casino-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">{lang === 'ar' ? 'عائد اللاعب' : 'Player RTP'}</h2>
            <p className="mt-1 text-lg font-black text-gold-300">{game.rtp}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">{t.demo}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/30">
              max {fmt(limits.maxBet)} · daily loss cap {fmt(limits.maxDailyLoss)}
            </p>
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/casino" className="chip-btn">
          ← {isAr ? 'كل الألعاب' : 'All games'}
        </Link>
      </div>
    </div>
  );
}
