'use client';

import PlayingCardFx, { type FxCard } from './PlayingCardFx';
import { SicBoStage, KenoCage, BaccaratStage } from './TableStages';
import { boardArt } from '@/lib/v5/art';
import { sfx } from '@/lib/sfx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError, fmt, announceChips} from '@/lib/client';
import { cn } from '@/lib/utils';
import { markPlayed } from '@/lib/play-signal';
import type { GameEntry } from '@/lib/games/registry';

type Limits = { minBet: number; maxBet: number; maxDailyLoss: number; maxPayout: number };

/** Plain thousands grouping: a limit reads 5,000, never 5.0K, on an Arabic board. */
const grouped = (n: number) => n.toLocaleString('en-US');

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
    startRound: 'ابدأ الجولة',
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
    startRound: 'Start round',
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

import { MinesBoard } from './MinesBoard';
import { WheelBoard } from './WheelBoard';
import { DragonTigerBoard } from './DragonTigerBoard';
import { LimboBoard } from './LimboBoard';
import { points } from '@/lib/format/money';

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
announceChips(r.balance);
        markPlayed();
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
        const outcomeObj = (r.outcome ?? {}) as Record<string, unknown>;
        const revealedCount =
          (Array.isArray(outcomeObj.revealed) ? (outcomeObj.revealed as number[]).length : 0) ||
          (Array.isArray(outcomeObj.picks) ? (outcomeObj.picks as number[]).length : 0) +
            (typeof outcomeObj.hit === 'number' ? 1 : 0);
        const hold = holdMs < 0 ? 400 + revealedCount * 120 : holdMs;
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
    const o = pendingOutcome ?? {};
    const total =
      (Array.isArray(o.revealed) ? (o.revealed as number[]).length : 0) ||
      (Array.isArray(o.picks) ? (o.picks as number[]).length : 0) + (typeof o.hit === 'number' ? 1 : 0);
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

  const spinWheel = () => {
    setSpinning(true);
    // 2600, not 2200: the wheel only starts turning when the drawn segment
    // comes back from the server, so its 2.2s spin ends a little after the
    // request. The result must not land on screen while the wheel is moving.
    void play({}, 2600);
    window.setTimeout(() => setSpinning(false), 2600);
  };

  function KenoBoard() {
    const drawn = (outcome.drawn as number[] | undefined) ?? [];
    return (
      <div
        className="relative space-y-3 overflow-hidden rounded-2xl border border-gold-500/30 bg-[#060d08] bg-cover bg-center p-3"
        style={boardArt('keno') ? { backgroundImage: `url(${boardArt('keno')})` } : undefined}
      >
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(3,8,5,.72),rgba(3,8,5,.9))]" />
        <div className="relative">
          <KenoCage drawing={busy} balls={drawn} />
        </div>
        <div className="relative mx-auto grid w-full max-w-[306px] grid-cols-10 gap-1">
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
        <p className="relative text-[11px] text-white/50">
          {t.picks}: {kenoPicks.length}/10 · {t.multiplier}: {last?.multiplier ?? '—'}×
        </p>
        <button
          type="button"
          disabled={busy || kenoPicks.length === 0}
          onClick={() => void play({ picks: kenoPicks })}
          className="relative w-full rounded-xl btn-gold py-3 text-sm font-bold text-black disabled:opacity-40"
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
        <BaccaratStage
          player={(outcome.player as string[] | undefined) ?? []}
          banker={(outcome.banker as string[] | undefined) ?? []}
          playerTotal={last ? Number(outcome.playerTotal ?? 0) : null}
          bankerTotal={last ? Number(outcome.bankerTotal ?? 0) : null}
          winner={last ? String(outcome.winner ?? outcome.result ?? '') || null : null}
          revealing={Boolean(last) && !busy}
          labels={{ player: t.betPlayer, banker: t.betBanker, tie: t.betTie }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ bet: baccaratBet })}
          className="w-full rounded-xl btn-gold py-3 text-sm font-bold text-black disabled:opacity-40"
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
        <SicBoStage
          dice={dice}
          rolling={busy}
          total={dice.length ? dice.reduce((a, b) => a + b, 0) : null}
          won={last ? last.payout > last.bet : null}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void play({ bet: sicboBet, totalPick: sicboTotal })}
          className="w-full rounded-xl btn-gold py-3 text-sm font-bold text-black disabled:opacity-40"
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
          className="w-full rounded-xl btn-gold py-3 text-sm font-bold text-black disabled:opacity-40"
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
          className="w-full rounded-xl btn-gold py-3 text-sm font-bold text-black disabled:opacity-40"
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
          className="w-full rounded-xl btn-gold py-3 text-sm font-bold text-black disabled:opacity-40"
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
          className="w-full rounded-xl btn-gold py-3 text-sm font-bold text-black disabled:opacity-40"
        >
          {busy ? t.playing : t.play}
        </button>
      </div>
    );
  }

  const board = () => {
    switch (kind) {
      case 'MINES':
        return (
          <MinesBoard
            copy={{ pickMines: t.pickMines, picks: t.picks, multiplier: t.multiplier, play: t.startRound, playing: t.playing }}
            busy={busy}
            last={last}
            revealing={revealing}
            pendingOutcome={pendingOutcome}
            revealCount={revealCount}
            play={play}
          />
        );
      case 'WHEEL':
        return (
          <WheelBoard
            copy={{ spin: t.spin, playing: t.playing }}
            busy={busy}
            anim={anim}
            spinning={spinning}
            revealing={revealing}
            pendingOutcome={pendingOutcome}
            outcome={outcome}
            last={last}
            onSpin={spinWheel}
          />
        );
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
      case 'DRAGON_TIGER':
        return <DragonTigerBoard busy={busy} last={last} play={play} lang={lang} />;
      case 'LIMBO':
        return <LimboBoard busy={busy} last={last} play={play} lang={lang} />;
      default:
        return null;
    }
  };

  // One order on every staged board: name and stake above the stage, the gold
  // action full width under it. Plinko and mines keep their own top bar because
  // their action sits at the bottom of the board.
  const topBar = kind === 'MINES' || kind === 'PLINKO' || kind === 'SICBO' || kind === 'BACCARAT' || kind === 'KENO';

  const rules = isAr ? game.rulesAr : game.rulesEn;
  const tutorial = isAr ? game.tutorialAr : game.tutorialEn;

  return (
    <div className="casino-stage-layout flex min-h-[calc(100dvh-8rem)] w-full flex-col gap-4">
      <div
        className={cn(
          'casino-shell z-30 border border-gold-400/20 bg-[#08090df2] shadow-2xl backdrop-blur-xl',
          // Plinko and mines put their action button at the bottom of the board,
          // where a pinned bar would sit on top of it. On those two the bar pins
          // at the top instead: the stake stays visible and the action stays clear.
          topBar ? 'order-first sticky top-0 casino-bar-solid' : 'order-last sticky bottom-0'
        )}
      >
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-2xl backdrop-blur">{game.icon}</span>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-white/45">FORTRESS ORIGINALS</p>
              <h1 className={cn('text-2xl font-black text-white sm:text-3xl', isAr ? 'font-sans' : 'font-display')}>
                {isAr ? game.titleAr : game.titleEn}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Pinned at the top, the page header right above already shows the
                balance; repeating it here reads as two headers. */}
            {topBar ? null : (
              <div className="casino-stat">
                <p className="text-[10px] text-white/45">{t.balance}</p>
                <p className="font-display text-base font-bold text-gold-300">{points(balance, lang)} ◈</p>
              </div>
            )}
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
              {points(v, lang)}
            </button>
          ))}
          <button type="button" className="bet-chip" onClick={() => setBet(Math.min(limits.maxBet, balance))}>
            {t.all}
          </button>
          {/* Sound and animation belong with the other controls, not floating in
              the pinned bar above the stage. */}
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

        {error ? (
          <p className="relative mt-3 rounded-xl border border-ruby-500/40 bg-ruby-500/10 px-3 py-2 text-xs text-ruby-300">{error}</p>
        ) : null}
      </div>

      <div className={cn('grid w-full grid-cols-1 gap-4 pb-2', topBar ? 'order-last' : 'order-first')}>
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
                //
                // Keno is the exception: its board is a full-width 80-number grid
                // that starts at the top of the card, so a pinned card covers the
                // first row. There the result sits in the flow, above the board,
                // where it covers nothing.
                kind === 'KENO'
                  ? 'relative mb-3 w-full rounded-xl border px-4 py-3 text-sm shadow-lg'
                  : 'pointer-events-none absolute end-3 top-16 z-20 max-w-[280px] rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur',
                last.payout > last.bet
                  ? 'border-jade-500/40 bg-jade-500/10 text-jade-200'
                  : 'border-white/10 bg-black/30 text-white/60'
              )}
            >
              <p className="font-semibold">{isAr ? last.detailAr : last.detailEn}</p>
              <p className="mt-1 text-xs opacity-70">
                {last.multiplier}× · {last.payout - last.bet >= 0 ? '+' : ''}
                {points(last.payout - last.bet, lang)} ◈
              </p>
            </div>
          ) : null}
        </div>

        <aside className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="casino-card p-4">
            <h2 className={cn('text-xs font-bold text-white/45', isAr ? 'tracking-normal' : 'uppercase tracking-widest')}>{t.history}</h2>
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

          <div className="casino-card min-w-0 p-4">
            <h2 className="text-xs font-bold tracking-normal text-white/45">عادل وقابل للتحقق</h2>
            {/* The fairness claim stays on the card; the seed does not. A 64-character
                hex string on the board reads as a broken string, not as proof, so it
                sits behind a tap for anyone who actually wants to verify a round. */}
            <p className="mt-2 text-[11px] leading-relaxed text-white/55">{t.fair}</p>
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] font-bold text-gold-300/80">اعرض البذرة للتحقق</summary>
              <div className="mt-2 min-w-0">
                <p dir="ltr" className="break-all font-mono text-[10px] leading-relaxed text-white/40 [overflow-wrap:anywhere]">{seedHash}</p>
                <p dir="ltr" className="mt-1 break-all font-mono text-[10px] leading-relaxed text-white/40 [overflow-wrap:anywhere]">{clientSeed}</p>
              </div>
            </details>
          </div>

          <div className="casino-card p-4">
            <h2 className={cn('text-xs font-bold text-white/45', isAr ? 'tracking-normal' : 'uppercase tracking-widest')}>
              {isAr ? 'حدود اللعبة والعائد' : 'Game limits and return'}
            </h2>
            <p className="mt-1 text-lg font-black text-gold-300">{game.rtp}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">{t.demo}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/30">
              {isAr
                ? `أقصى رهان ${grouped(limits.maxBet)} نقطة · حد الخسارة اليومي ${grouped(limits.maxDailyLoss)} نقطة`
                : `max ${grouped(limits.maxBet)} · daily loss cap ${grouped(limits.maxDailyLoss)}`}
            </p>
          </div>
        </aside>
      </div>

      {/* The v5 shell header already carries the title and the way back, so the
          in-page link is a second copy of it on the pinned-bar boards. */}
      {topBar ? null : (
        <div className="flex flex-wrap gap-2">
          <Link href="/casino" className="chip-btn">
            ← {isAr ? 'كل الألعاب' : 'All games'}
          </Link>
        </div>
      )}
    </div>
  );
}
