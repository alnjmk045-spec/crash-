'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, fmt } from '@/lib/client';
import { cn } from '@/lib/utils';
import { sfx } from '@/lib/sfx';
import { markPlayed } from '@/lib/play-signal';
import { points } from '@/lib/format/money';
import type { GameEntry } from '@/lib/games/registry';
import type { Lang } from '@/lib/i18n';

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

const SUIT_GLYPH: Record<string, string> = { '♠': '♠', '♥': '♥', '♦': '♦', '♣': '♣' };

function Card({ token, hidden }: { token: string; hidden?: boolean }) {
  const suit = token.slice(-1);
  const rank = token.slice(0, -1);
  const red = suit === '♥' || suit === '♦';
  return (
    <span
      className={cn(
        'relative grid h-14 w-10 shrink-0 place-items-center rounded-lg border text-sm font-black shadow-lg transition-transform duration-300',
        hidden
          ? 'border-gold-500/40 bg-[linear-gradient(135deg,#1b1b22,#0a0a0d)] text-transparent'
          : 'border-white/15 bg-[#f7f3e8] text-[#111]',
        hidden && 'after:absolute after:inset-1 after:rounded after:border after:border-gold-500/25 after:bg-[radial-gradient(circle_at_50%_50%,rgba(212,175,55,.25),transparent_70%)]'
      )}
    >
      {hidden ? '' : <span className={cn('flex flex-col items-center leading-none', red && 'text-[#b3121f]')}>
        <span>{rank}</span>
        <span className="text-base">{SUIT_GLYPH[suit] ?? ''}</span>
      </span>}
    </span>
  );
}

export function ArcadeClient({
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
  lang: Lang;
}) {
  const ar = lang === 'ar';
  const kind = game.casinoKind ?? '';

  const [balance, setBalance] = useState(initialBalance);
  const [bet, setBet] = useState(Math.max(limits.minBet, 50));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [last, setLast] = useState<PlayRes | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [sound, setSound] = useState(true);
  const [revealing, setRevealing] = useState(false);
  const [revealStep, setRevealStep] = useState(0);

  // per-game choices
  const [side, setSide] = useState<'heads' | 'tails'>('heads');
  const [flips, setFlips] = useState(1);
  const [andarSide, setAndarSide] = useState<'andar' | 'bahar'>('andar');
  const [colourBet, setColourBet] = useState<'red' | 'green' | 'violet' | 'number'>('red');
  const [colourPick, setColourPick] = useState(7);
  const [target, setTarget] = useState(2);

  useEffect(() => setSound(localStorage.getItem('fortress_sound') !== 'off'), []);

  const quick = useMemo(
    () => [limits.minBet, 50, 100, 250, 500, 1000].filter((v, i, a) => v <= limits.maxBet && a.indexOf(v) === i),
    [limits.minBet, limits.maxBet]
  );

  const params = useCallback((): Record<string, unknown> => {
    switch (kind) {
      case 'COIN_FLIP':
        return { side, flips };
      case 'ANDAR_BAHAR':
        return { side: andarSide };
      case 'COLOR_PREDICTION':
        return { bet: colourBet, pick: colourPick };
      case 'AVIATOR':
        return { target };
      default:
        return {};
    }
  }, [kind, side, flips, andarSide, colourBet, colourPick, target]);

  const play = useCallback(async () => {
    setBusy(true);
    setError('');
    setRevealing(true);
    setRevealStep(0);
    try {
      const r = await api<PlayRes>('/api/casino/bet', {
        method: 'POST',
        json: { game: kind, bet, params: params(), requestId: crypto.randomUUID() }
      });
      setBalance(r.balance);
      markPlayed();
      // The reveal runs before the outcome is printed, so the result is never
      // read off the screen before the animation lands.
      const steps = kind === 'SCRATCH' ? 9 : kind === 'AVIATOR' ? 8 : 4;
      for (let i = 1; i <= steps; i++) {
        // eslint-disable-next-line no-await-in-loop
        await new Promise((res) => setTimeout(res, kind === 'AVIATOR' ? 110 : 90));
        setRevealStep(i);
      }
      setLast(r);
      sfx.chip();
      setHistory((h) =>
        [
          { id: r.betId, label: `${r.multiplier}×`, win: r.payout > r.bet, amount: r.payout - r.bet, at: new Date().toISOString() },
          ...h
        ].slice(0, 10)
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'حصل خطأ' : 'Something went wrong');
    } finally {
      setRevealing(false);
      setBusy(false);
    }
  }, [ar, bet, kind, params]);

  const outcome = (last?.outcome ?? {}) as Record<string, unknown>;
  const won = last ? last.payout > last.bet : false;

  /* ── boards ─────────────────────────────────────────────────────── */

  const coinBoard = (
    <div className="relative grid place-items-center gap-4 py-6">
      <div className="relative h-32 w-32 [perspective:800px]">
        <div
          className={cn(
            'absolute inset-0 grid place-items-center rounded-full border-4 border-gold-400/60 bg-[radial-gradient(circle_at_32%_28%,#f6e6a8,#c9a227_55%,#7a5f10)] text-2xl font-black text-black shadow-[0_0_45px_rgba(212,175,55,.45)] transition-transform duration-700',
            revealing && 'animate-[spin_0.7s_linear_infinite]'
          )}
          style={{ transformStyle: 'preserve-3d' }}
        >
          {last && !revealing ? ((outcome.results as string[])?.[0] === 'heads' ? 'صورة' : 'كتابة') : '؟'}
        </div>
      </div>
      {last && !revealing ? (
        <p className="text-xs text-white/60">
          {(outcome.results as string[])?.map((r) => (r === 'heads' ? 'صورة' : 'كتابة')).join(' · ')}
        </p>
      ) : null}
      <div className="flex gap-2">
        {(['heads', 'tails'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSide(s)}
            className={cn(
              'rounded-xl border px-5 py-2 text-sm font-bold transition',
              side === s ? 'border-gold-400 bg-gold-500/20 text-gold-200' : 'border-white/10 bg-white/[0.04] text-white/60'
            )}
          >
            {s === 'heads' ? 'صورة' : 'كتابة'}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 text-[11px] text-white/50">
        <span>{ar ? 'عدد الجولات' : 'Flips'}</span>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setFlips(n)}
            className={cn(
              'h-8 w-8 rounded-lg border text-xs font-bold',
              flips === n ? 'border-gold-400 bg-gold-500/20 text-gold-200' : 'border-white/10 text-white/50'
            )}
          >
            {n}
          </button>
        ))}
        <span className="ms-1 text-gold-300/80">{fmt(Math.round(Math.pow(1.96, flips) * 100) / 100)}×</span>
      </div>
    </div>
  );

  const andarBoard = (
    <div className="grid gap-4 py-4">
      <div className="flex items-center justify-center gap-3">
        <span className="text-[10px] uppercase tracking-widest text-white/40">{ar ? 'الجوكر' : 'Joker'}</span>
        {typeof outcome.joker === 'string' ? <Card token={outcome.joker as string} /> : <Card token="?♠" hidden />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(['andar', 'bahar'] as const).map((s) => {
          const pile = (outcome[s] as string[]) ?? [];
          const winner = outcome.winner === s;
          return (
            <div
              key={s}
              className={cn(
                'rounded-2xl border p-3 transition',
                andarSide === s ? 'border-gold-400/70 bg-gold-500/10' : 'border-white/10 bg-white/[0.03]',
                last && winner && 'shadow-[0_0_30px_rgba(212,175,55,.35)]'
              )}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold">{s === 'andar' ? 'أندار' : 'باهار'}</span>
                <span className="text-[10px] text-gold-300/80">{s === 'andar' ? '2.13×' : '1.79×'}</span>
              </div>
              <div className="flex -space-x-3 rtl:space-x-reverse">
                {(pile.length ? pile.slice(0, 5) : ['?♠', '?♠', '?♠']).map((c, i) => (
                  <Card key={`${s}-${i}`} token={c} hidden={c.startsWith('?')} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-center gap-2">
        {(['andar', 'bahar'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setAndarSide(s)}
            className={cn(
              'rounded-xl border px-5 py-2 text-sm font-bold',
              andarSide === s ? 'border-gold-400 bg-gold-500/20 text-gold-200' : 'border-white/10 bg-white/[0.04] text-white/60'
            )}
          >
            {s === 'andar' ? 'أندار' : 'باهار'}
          </button>
        ))}
      </div>
    </div>
  );

  const teenBoard = (
    <div className="grid gap-4 py-4">
      {([
        ['player', ar ? 'إيدك' : 'Your hand'],
        ['dealer', ar ? 'إيد البنك' : "House hand"]
      ] as const).map(([key, label]) => {
        const cards = (outcome[key] as string[]) ?? [];
        const handName = outcome[key === 'player' ? 'playerHand' : 'dealerHand'] as string | undefined;
        return (
          <div key={key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold">{label}</span>
              {handName ? <span className="rounded-full bg-gold-500/15 px-2 py-0.5 text-[10px] text-gold-200">{handName}</span> : null}
            </div>
            <div className="flex gap-2">
              {(cards.length ? cards : ['?♠', '?♠', '?♠']).map((c, i) => (
                <Card key={`${key}-${i}`} token={c} hidden={c.startsWith('?')} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  const scratchBoard = (
    <div className="py-4">
      <div className="mx-auto grid w-full max-w-[280px] grid-cols-3 gap-2">
        {Array.from({ length: 9 }).map((_, i) => {
          const grid = (outcome.grid as string[]) ?? [];
          const symbol = grid[i];
          const isLine = i === 3 || i === 4 || i === 5;
          const shown = Boolean(symbol) && revealStep > i;
          const emoji: Record<string, string> = { cherry: '🍒', lemon: '🍋', bell: '🔔', diamond: '💎', seven: '7️⃣' };
          return (
            <div
              key={i}
              className={cn(
                'relative grid aspect-square place-items-center rounded-xl border text-3xl transition-all duration-300',
                isLine ? 'border-gold-400/40' : 'border-white/10',
                shown ? 'bg-white/[0.06]' : 'bg-[linear-gradient(135deg,#3a2f12,#191308)]'
              )}
            >
              {shown ? (
                <span className="drop-shadow">{emoji[symbol] ?? '🍒'}</span>
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-widest text-gold-300/50">
                  {ar ? 'اخدش' : 'scratch'}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-center text-[10px] text-white/40">
        {ar ? 'خط الفوز هو الصف اللي في النص' : 'The middle row is the win line'}
      </p>
    </div>
  );

  const colourBoard = (
    <div className="grid gap-4 py-4">
      <div className="grid place-items-center">
        <div
          className={cn(
            'grid h-24 w-24 place-items-center rounded-full text-4xl font-black shadow-[0_0_60px_rgba(212,175,55,.35)] transition-all duration-500',
            outcome.colour === 'red' && 'bg-[radial-gradient(circle,#ff5d5d,#7d1010)]',
            outcome.colour === 'green' && 'bg-[radial-gradient(circle,#54e08a,#0d5c2c)]',
            outcome.colour === 'violet' && 'bg-[radial-gradient(circle,#c084fc,#4c1d95)]',
            !outcome.colour && 'bg-[radial-gradient(circle,#2a2a33,#0b0b10)] text-white/30'
          )}
        >
          {typeof outcome.number === 'number' ? outcome.number : '?'}
        </div>
      </div>
      <div className="flex justify-center gap-2">
        {([
          ['red', ar ? 'أحمر' : 'Red', '2.4×'],
          ['green', ar ? 'أخضر' : 'Green', '2.4×'],
          ['violet', ar ? 'بنفسجي' : 'Violet', '4.7×']
        ] as const).map(([key, label, mult]) => (
          <button
            key={key}
            type="button"
            onClick={() => setColourBet(key)}
            className={cn(
              'rounded-xl border px-3 py-2 text-xs font-bold',
              colourBet === key ? 'border-gold-400 bg-gold-500/20 text-gold-200' : 'border-white/10 bg-white/[0.04] text-white/60'
            )}
          >
            {label} <span className="text-gold-300/70">{mult}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {Array.from({ length: 10 }).map((_, n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setColourBet('number');
              setColourPick(n);
            }}
            className={cn(
              'h-9 w-9 rounded-lg border text-xs font-bold',
              colourBet === 'number' && colourPick === n
                ? 'border-gold-400 bg-gold-500/20 text-gold-200'
                : 'border-white/10 bg-white/[0.03] text-white/60'
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );

  const aviatorBoard = (
    <div className="relative h-56 overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_50%_120%,rgba(212,175,55,.18),transparent_60%)]">
      <div className="absolute inset-x-0 bottom-0 h-px bg-white/10" />
      <div
        className="absolute text-4xl transition-all duration-700 ease-out"
        style={{
          left: `${Math.min(78, 8 + revealStep * 9)}%`,
          bottom: `${Math.min(70, revealStep * 8)}%`,
          transform: 'rotate(-18deg)'
        }}
      >
        ✈️
      </div>
      <div className="absolute inset-x-0 top-4 text-center">
        <p className="font-display text-3xl font-black text-gold-300">
          {last && !revealing ? `${Number(outcome.crashPoint ?? 1).toFixed(2)}×` : revealing ? `${(1 + revealStep * 0.4).toFixed(2)}×` : `${target.toFixed(2)}×`}
        </p>
        <p className="text-[10px] uppercase tracking-widest text-white/40">
          {last && !revealing ? (outcome.jumped ? (ar ? 'قفزت في الوقت' : 'Jumped in time') : ar ? 'الطيارة طارت' : 'Flew away') : ar ? 'استهدف الارتفاع' : 'Target height'}
        </p>
      </div>
      <div className="absolute inset-x-0 bottom-3 flex flex-wrap justify-center gap-1.5 px-3">
        {[1.5, 2, 3, 5, 10].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTarget(t)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-[11px] font-bold',
              target === t ? 'border-gold-400 bg-gold-500/20 text-gold-200' : 'border-white/10 bg-black/30 text-white/55'
            )}
          >
            {t}×
          </button>
        ))}
      </div>
    </div>
  );

  const board =
    kind === 'COIN_FLIP'
      ? coinBoard
      : kind === 'ANDAR_BAHAR'
        ? andarBoard
        : kind === 'TEEN_PATTI'
          ? teenBoard
          : kind === 'SCRATCH'
            ? scratchBoard
            : kind === 'COLOR_PREDICTION'
              ? colourBoard
              : kind === 'AVIATOR'
                ? aviatorBoard
                : null;

  return (
    <div className="casino-stage-layout flex min-h-[calc(100dvh-8rem)] w-full flex-col gap-4">
      <div className="casino-shell casino-bar-solid z-30 order-first border border-gold-400/20 shadow-2xl backdrop-blur-xl sticky top-0">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-2xl backdrop-blur">{game.icon}</span>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-white/45">FORTRESS ARCADE</p>
              <h1 className="font-display text-xl font-black text-white sm:text-2xl">{ar ? game.titleAr : game.titleEn}</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSound((s) => { localStorage.setItem('fortress_sound', s ? 'off' : 'on'); return !s; })}
            aria-pressed={sound}
            className={cn('bet-chip', sound && 'text-gold-200')}
            title={ar ? 'الصوت' : 'Sound'}
          >
            {sound ? '🔊' : '🔇'}
          </button>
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
              aria-label={ar ? 'الرهان' : 'Stake'}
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
            {ar ? 'الكل' : 'Max'}
          </button>
        </div>

        {error ? (
          <p className="relative mt-3 rounded-xl border border-ruby-500/40 bg-ruby-500/10 px-3 py-2 text-xs text-ruby-300">{error}</p>
        ) : null}
      </div>

      <div className="grid w-full grid-cols-1 gap-4 pb-2">
        <div className="casino-card relative w-full self-start p-4 pb-6 sm:p-7">
          {board}
          <button
            type="button"
            disabled={busy}
            onClick={play}
            className={cn(
              'mt-3 w-full rounded-xl py-3 text-sm font-black transition',
              busy ? 'bg-white/10 text-white/40' : 'bg-gradient-to-r from-amber-300 to-yellow-500 text-black shadow-[0_10px_30px_rgba(212,175,55,.35)]'
            )}
          >
            {busy ? (ar ? 'بتحسب…' : 'Settling…') : ar ? 'العب' : 'Play'}
          </button>
          {last && !revealing ? (
            <p className={cn('mt-3 text-center text-xs font-bold', won ? 'text-jade-400' : 'text-white/50')}>
              {ar ? last.detailAr : last.detailEn}
            </p>
          ) : null}
        </div>

        <aside className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="casino-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">{ar ? 'آخر الجولات' : 'Recent rounds'}</h2>
            <div className="mt-3 space-y-1.5">
              {history.length === 0 ? (
                <p className="text-[11px] text-white/35">{ar ? 'لسه مفيش جولات — ابدأ اللعب.' : 'No rounds yet. Start playing.'}</p>
              ) : null}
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
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">عادل وقابل للتحقق</h2>
            <div className="mt-2 min-w-0">
              <p dir="ltr" className="break-all font-mono text-[10px] leading-relaxed text-white/40 [overflow-wrap:anywhere]">{seedHash}</p>
              <p dir="ltr" className="mt-1 break-all font-mono text-[10px] leading-relaxed text-white/40 [overflow-wrap:anywhere]">{clientSeed}</p>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">
              {ar ? 'كل جولة بتتحسب على الخادم من بذرة معلنة، وتقدر تراجعها بعد كده.' : 'Every round is settled on the server from a published seed and can be reviewed afterwards.'}
            </p>
          </div>

          <div className="casino-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/45">{ar ? 'عائد اللاعب' : 'Player RTP'}</h2>
            <p className="mt-1 text-lg font-black text-gold-300">{game.rtp}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">
              {ar ? 'وضع تجريبي — الرهان بالنقاط فقط' : 'Demo mode — points only'}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/30">
              max {fmt(limits.maxBet)} · daily loss cap {fmt(limits.maxDailyLoss)}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
