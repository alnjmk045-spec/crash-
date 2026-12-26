'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiClientError, fmt } from '@/lib/client';
import { multiplierAt, msToReach, toCents } from '@/lib/club/crash';

/**
 * The live crash stage.
 *
 * The rise is drawn on requestAnimationFrame with the same curve the server
 * prices with (lib/club/crash.ts), and the poll only corrects it: the server's
 * clock is what decides, so the client keeps a skew offset rather than trusting
 * its own clock against a timestamp from another machine.
 */

type Active = {
  status: 'active';
  betId: string;
  bet: number;
  balance: number;
  startedAt: number;
  serverNow: number;
  crashed: boolean;
  crashPoint?: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
};

type Settled = {
  status: 'settled';
  betId: string;
  bet: number;
  balance: number;
  payout: number;
  multiplier: number;
  serverNow: number;
  outcome: { crashPoint?: number; serverSeed?: string; serverSeedHash?: string; clientSeed?: string; nonce?: number };
};

type Round = Active | Settled;

const W = 960;
const H = 330;
const PAD_X = 24;
const PAD_Y = 26;
const POINTS = 40;

function curvePath(spanMs: number, topMult: number, upToMs: number): string {
  const span = Math.max(1, spanMs);
  const top = Math.max(1.01, topMult);
  let d = '';
  for (let i = 0; i <= POINTS; i++) {
    const t = (span * i) / POINTS;
    if (t > upToMs) break;
    const m = Math.min(multiplierAt(t), top);
    const x = PAD_X + (t / span) * (W - PAD_X * 2);
    const y = H - PAD_Y - ((m - 1) / (top - 1)) * (H - PAD_Y * 2);
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const mt = Math.min(multiplierAt(upToMs), top);
  const x = PAD_X + (Math.min(upToMs, span) / span) * (W - PAD_X * 2);
  const y = H - PAD_Y - ((mt - 1) / (top - 1)) * (H - PAD_Y * 2);
  return `${d}L${x.toFixed(1)} ${y.toFixed(1)}`;
}

export default function LiveCrashClient({
  initialBalance,
  minBet,
  maxBet,
  lang = 'ar'
}: {
  initialBalance: number;
  minBet: number;
  maxBet: number;
  lang?: 'ar' | 'en';
}) {
  const ar = lang === 'ar';
  const [balance, setBalance] = useState(initialBalance);
  const [bet, setBet] = useState(Math.max(minBet, 50));
  const [round, setRound] = useState<Round | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const startedAtRef = useRef<number | null>(null);
  const skewRef = useRef(0);
  const liveRef = useRef(false);
  const betRef = useRef(bet);
  betRef.current = bet;

  const numberRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const fillRef = useRef<SVGPathElement | null>(null);

  const paint = useCallback((elapsed: number, m: number, span: number, top: number) => {
    const d = curvePath(span, top, elapsed);
    if (pathRef.current) pathRef.current.setAttribute('d', d);
    if (fillRef.current) fillRef.current.setAttribute('d', `${d}L${W - PAD_X} ${H - PAD_Y}L${PAD_X} ${H - PAD_Y}Z`);
    if (numberRef.current) numberRef.current.textContent = `${m.toFixed(2)}×`;
    if (buttonRef.current) {
      buttonRef.current.textContent = ar
        ? `اسحب الآن · ${fmt(Math.floor(betRef.current * m))}`
        : `CASH OUT · ${fmt(Math.floor(betRef.current * m))}`;
    }
  }, [ar]);

  // The rise itself: one frame loop, no state churn, corrected by the poll.
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      const startedAt = startedAtRef.current;
      if (liveRef.current && startedAt) {
        const elapsed = Math.max(0, Date.now() + skewRef.current - startedAt);
        const m = Math.max(1, toCents(multiplierAt(elapsed)));
        const span = Math.max(8000, elapsed * 1.15);
        const top = Math.max(2, Math.min(30, m * 1.25));
        paint(elapsed, m, span, top);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [paint]);

  const adopt = useCallback((r: Round) => {
    setRound(r);
    setBalance(r.balance);
    skewRef.current = r.serverNow - Date.now();
    if (r.status === 'active') {
      startedAtRef.current = r.startedAt;
      liveRef.current = !r.crashed;
      if (r.crashed) {
        const cp = r.crashPoint ?? 1;
        const span = Math.max(1000, msToReach(cp) * 1.05);
        paint(msToReach(cp), cp, span, Math.max(2, Math.min(30, cp * 1.25)));
      }
    } else {
      liveRef.current = false;
      startedAtRef.current = null;
      const end = r.payout > 0 ? r.multiplier : r.outcome.crashPoint ?? 1;
      const span = Math.max(1000, msToReach(end) * 1.05);
      paint(msToReach(end), end, span, Math.max(2, Math.min(30, end * 1.25)));
    }
  }, [paint]);

  const refresh = useCallback(async (betId: string) => {
    try {
      const r = await api<Active | Settled>(`/api/casino/crash/${betId}`);
      adopt(r);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : ar ? 'تعذر تحديث الجولة' : 'Could not refresh round');
    }
  }, [adopt, ar]);

  useEffect(() => {
    let mounted = true;
    api<Active | { status: 'none' }>('/api/casino/crash/active')
      .then((r) => {
        if (!mounted || r.status === 'none') return;
        adopt(r);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [adopt]);

  const activeBetId = round && round.status === 'active' ? round.betId : null;
  const live = round?.status === 'active' && !round.crashed;
  useEffect(() => {
    if (!live || !activeBetId) return;
    const id = activeBetId;
    const timer = window.setInterval(() => void refresh(id), 400);
    return () => window.clearInterval(timer);
  }, [live, activeBetId, refresh]);

  async function start() {
    setBusy(true);
    setError('');
    try {
      const r = await api<Active>('/api/casino/crash/start', {
        method: 'POST',
        json: { bet, requestId: crypto.randomUUID() }
      });
      adopt(r);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : ar ? 'تعذر بدء الجولة' : 'Could not start round');
    } finally {
      setBusy(false);
    }
  }

  async function cashOut() {
    if (!round || round.status !== 'active' || round.crashed) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<Settled>('/api/casino/crash/cashout', {
        method: 'POST',
        json: { betId: round.betId }
      });
      adopt(r);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : ar ? 'تعذر السحب' : 'Cash out failed');
      void refresh(round.betId);
    } finally {
      setBusy(false);
    }
  }

  const setQuickBet = (value: number) => setBet(Math.max(minBet, Math.min(maxBet, value)));
  const terminal = round?.status === 'settled' ? round : null;
  const crashed = round?.status === 'active' && round.crashed ? round : null;
  const statusText = live
    ? ar ? '● الجولة جارية' : '● Round live'
    : crashed
      ? ar ? '● انفجرت' : '● Crashed'
      : ar ? '● انتظار الجولة' : '● Waiting';

  return (
    <main className="crash-live-v6 relative flex min-h-[calc(100dvh-5rem)] w-full flex-col overflow-hidden rounded-3xl border border-amber-400/20 bg-[#07090f] text-white shadow-2xl">
      <div className="absolute inset-0 pointer-events-none opacity-40" style={{ backgroundImage: 'radial-gradient(circle at 50% 30%, rgba(34,110,170,.22), transparent 55%), linear-gradient(135deg, transparent 60%, rgba(212,165,70,.08))' }} />
      <header className="relative flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-7">
        <div>
          <p className="text-[10px] tracking-[.3em] text-amber-300/60">FORTRESS ORIGINALS</p>
          <h1 className="text-xl font-black">{ar ? 'كراش مباشر' : 'Live Crash'}</h1>
        </div>
        <div className="rounded-xl border border-amber-300/20 bg-black/40 px-4 py-2 text-end">
          <p className="text-[10px] text-white/45">{ar ? 'رصيد الكازينو' : 'Casino balance'}</p>
          <p className="font-bold tabular-nums text-amber-300">{fmt(balance)} ◈</p>
        </div>
      </header>

      <section className="relative flex flex-1 flex-col justify-center px-3 py-5 sm:px-7">
        <div className="mb-3 flex items-center justify-between text-xs text-white/40">
          <span>{ar ? 'المضاعف المباشر' : 'Live multiplier'}</span>
          <span className={live ? 'text-emerald-300' : crashed || terminal ? 'text-rose-300' : 'text-white/35'}>{statusText}</span>
        </div>
        <div className="relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-sky-300/15 bg-gradient-to-b from-[#0b1930] via-[#0b1020] to-[#080a10]">
          <div className="z-10 text-center">
            <div
              ref={numberRef}
              className={`font-black tabular-nums leading-none ${terminal ? (terminal.payout > 0 ? 'text-emerald-300' : 'text-rose-400') : crashed ? 'text-rose-400' : 'text-white'}`}
              style={{ fontSize: 'clamp(3.5rem,12vw,8rem)' }}
            >
              1.00×
            </div>
            {terminal && (
              <p className="mt-3 text-sm font-bold">
                {terminal.payout > 0 ? (ar ? 'تم السحب بنجاح' : 'Cashed out') : ar ? 'انفجرت الجولة' : 'Round crashed'}
              </p>
            )}
            {crashed && !terminal && <p className="mt-3 text-sm font-bold">{ar ? 'انفجرت الجولة' : 'Round crashed'}</p>}
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[75%] w-full">
            <defs>
              <linearGradient id="live-crash-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity=".28" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path ref={fillRef} d="" fill="url(#live-crash-fill)" />
            <path ref={pathRef} d={`M${PAD_X} ${H - PAD_Y}`} fill="none" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      </section>

      <footer className="relative border-t border-white/10 bg-black/60 p-4 sm:px-7">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label className="mb-2 block text-xs text-white/50">{ar ? 'قيمة الرهان' : 'Stake'}</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label={ar ? 'قيمة الرهان' : 'Stake'}
                type="number"
                min={minBet}
                max={maxBet}
                value={bet}
                disabled={!!live || busy}
                onChange={(e) => setQuickBet(Number(e.target.value) || minBet)}
                className="w-28 rounded-xl border border-white/15 bg-white/5 px-3 py-3 font-bold outline-none focus:border-amber-300"
              />
              {[50, 100, 250, 500, 1000]
                .filter((n) => n >= minBet && n <= maxBet)
                .map((n) => (
                  <button
                    key={n}
                    disabled={!!live || busy}
                    onClick={() => setQuickBet(n)}
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70 hover:border-amber-300/50 disabled:opacity-40"
                  >
                    {n}
                  </button>
                ))}
            </div>
            <p className="mt-2 text-[10px] text-white/35">
              {ar ? `الحدود: ${minBet} – ${maxBet} شريحة. الرصيد ترفيهي بلا قيمة نقدية.` : `Limits: ${minBet}–${maxBet} chips. Entertainment chips have no cash value.`}
            </p>
          </div>
          {live ? (
            <button
              ref={buttonRef}
              onClick={cashOut}
              disabled={busy}
              className="min-h-14 rounded-xl bg-emerald-500 px-8 text-lg font-black text-black shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            >
              {ar ? 'اسحب الآن' : 'CASH OUT'}
            </button>
          ) : (
            <button
              onClick={start}
              disabled={busy || !!terminal || !!crashed}
              className="min-h-14 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 px-8 text-lg font-black text-black shadow-lg shadow-amber-500/20 disabled:opacity-50"
            >
              {busy ? '…' : ar ? 'ابدأ الجولة' : 'START ROUND'}
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}
        {crashed && !terminal && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-rose-300">
              {ar ? 'نقطة الانفجار' : 'Crash point'}: {(crashed.crashPoint ?? 1).toFixed(2)}×
            </span>
            <button onClick={start} className="rounded-lg border border-white/10 px-3 py-2 text-white/70">
              {ar ? 'جولة جديدة' : 'New round'}
            </button>
          </div>
        )}
        {terminal && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={terminal.payout > 0 ? 'text-emerald-300' : 'text-rose-300'}>
              {ar ? 'النتيجة' : 'Result'}: {terminal.payout > 0 ? '+' : ''}
              {fmt(terminal.payout - terminal.bet)} ◈
            </span>
            <span className="text-white/35">
              {ar ? 'نقطة الانفجار' : 'Crash point'}: {terminal.outcome.crashPoint?.toFixed(2) ?? '—'}×
            </span>
            <button
              onClick={() => {
                setRound(null);
                setError('');
                liveRef.current = false;
                startedAtRef.current = null;
                if (numberRef.current) numberRef.current.textContent = '1.00×';
                if (pathRef.current) pathRef.current.setAttribute('d', `M${PAD_X} ${H - PAD_Y}`);
                if (fillRef.current) fillRef.current.setAttribute('d', '');
              }}
              className="rounded-lg border border-white/10 px-3 py-2 text-white/70"
            >
              {ar ? 'جولة جديدة' : 'New round'}
            </button>
          </div>
        )}
        {terminal?.outcome.serverSeed && (
          <p className="mt-2 break-all text-[10px] text-white/30">
            {ar ? 'بذرة الجولة المكشوفة:' : 'Revealed server seed:'} {terminal.outcome.serverSeed}
          </p>
        )}
      </footer>
    </main>
  );
}
