'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiClientError, fmt, announceChips} from '@/lib/client';
import { multiplierAt, msToReach, toCents } from '@/lib/club/crash';
import type { RoundView } from '@/lib/casino/crash-round';
import { markPlayed } from '@/lib/play-signal';
import { points } from '@/lib/format/money';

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
  const [round, setRound] = useState<Round | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Two bet slots, the way a crash table is laid out: each carries its own stake
  // and its own auto cash-out, and the selected one is the one in red. The round
  // engine takes one bet per player at a time, so only one slot can be in play;
  // the other waits for the next round instead of pretending to hold a bet.
  const [selected, setSelected] = useState(0);
  const [slots, setSlots] = useState([
    { stake: Math.max(minBet, 50), auto: '' },
    { stake: Math.max(minBet, 50), auto: '' }
  ]);
  const [owner, setOwner] = useState<number | null>(null);
  const [history, setHistory] = useState<{ id: string; point: number }[]>([]);
  const [muted, setMuted] = useState(false);
  // The shared round everyone is in. It comes from the server clock, so this is
  // a display of the round, never a timer of our own.
  const [rv, setRv] = useState<RoundView | null>(null);
  const ownerRef = useRef<number | null>(null);
  const autoTargetRef = useRef<number | null>(null);
  const autoDoneRef = useRef(false);
  const cashOutRef = useRef<(() => void) | null>(null);
  const audioRef = useRef<AudioContext | null>(null);

  /** Three cues only: the round opens, the press lands, the rise ends. No files. */
  const cue = useCallback((freq: number, ms: number, shape: OscillatorType = 'sine') => {
    if (muted) return;
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = audioRef.current ?? new Ctor();
      audioRef.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = shape;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + ms / 1000 + 0.02);
    } catch {
      /* a browser that refuses audio just stays quiet */
    }
  }, [muted]);

  const startedAtRef = useRef<number | null>(null);
  const skewRef = useRef(0);
  const liveRef = useRef(false);
  const betRef = useRef(Math.max(minBet, 50));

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
        // Auto cash-out: a client press at the target, priced by the server like
        // any other press. It runs while this tab is open and no longer than that.
        const target = autoTargetRef.current;
        if (target && !autoDoneRef.current && m >= target) {
          autoDoneRef.current = true;
          cashOutRef.current?.();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [paint]);

  const adopt = useCallback((r: Round) => {
    setRound(r);
    setBalance(r.balance);
announceChips(r.balance);
    skewRef.current = r.serverNow - Date.now();
    if (r.status === 'active') {
      startedAtRef.current = r.startedAt;
      if (r.crashed) cue(140, 320, 'sawtooth');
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
    let alive = true;
    const tick = () => {
      api<RoundView>('/api/casino/crash/round')
        .then((r) => {
          if (alive) setRv(r);
        })
        .catch(() => undefined);
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const r = await api<{ rounds: { id: string; point: number }[] }>('/api/casino/crash/history');
      setHistory(r.rounds.slice(0, 24));
    } catch {
      /* the rail is decoration only when it has data; a failed read leaves it out */
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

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

  useEffect(() => {
    if (!rv) return;
    if (round && round.status === 'active') return; // our own bet drives the stage
    skewRef.current = rv.serverNow - Date.now();
    if (rv.phase === 'running') {
      startedAtRef.current = rv.serverNow - rv.elapsedMs;
      liveRef.current = true;
    } else if (rv.phase === 'settling') {
      liveRef.current = false;
      startedAtRef.current = null;
      const cp = rv.crashPoint ?? 1;
      const span = Math.max(1000, msToReach(cp) * 1.05);
      paint(msToReach(cp), cp, span, Math.max(2, Math.min(30, cp * 1.25)));
    } else {
      liveRef.current = false;
      startedAtRef.current = null;
    }
  }, [rv, round, paint]);

  const activeBetId = round && round.status === 'active' ? round.betId : null;
  const live = round?.status === 'active' && !round.crashed;
  useEffect(() => {
    if (!live || !activeBetId) return;
    const id = activeBetId;
    const timer = window.setInterval(() => void refresh(id), 400);
    return () => window.clearInterval(timer);
  }, [live, activeBetId, refresh]);

  async function start(slotIndex: number) {
    setBusy(true);
    setError('');
    setSelected(slotIndex);
    const stake = Math.max(minBet, Math.min(maxBet, slots[slotIndex].stake));
    const auto = Number(slots[slotIndex].auto);
    try {
      const r = await api<Active>('/api/casino/crash/start', {
        method: 'POST',
        json: { bet: stake, requestId: crypto.randomUUID() }
      });
      cue(520, 120);
      markPlayed();
      ownerRef.current = slotIndex;
      setOwner(slotIndex);
      betRef.current = stake;
      autoDoneRef.current = false;
      autoTargetRef.current = Number.isFinite(auto) && auto > 1 ? auto : null;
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
      cue(880, 110);
      const r = await api<Settled>('/api/casino/crash/cashout', {
        method: 'POST',
        json: { betId: round.betId }
      });
      adopt(r);
      markPlayed();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : ar ? 'تعذر السحب' : 'Cash out failed');
      void refresh(round.betId);
    } finally {
      setBusy(false);
    }
  }

  cashOutRef.current = cashOut;

  const setSlot = (i: number, patch: Partial<{ stake: number; auto: string }>) =>
    setSlots((prev) => prev.map((slot, index) => (index === i ? { ...slot, ...patch } : slot)));
  const setStake = (i: number, value: number) => setSlot(i, { stake: Math.max(minBet, Math.min(maxBet, value || minBet)) });
  const terminal = round?.status === 'settled' ? round : null;
  useEffect(() => {
    if (terminal) void loadHistory();
  }, [terminal, loadHistory]);
  const crashed = round?.status === 'active' && round.crashed ? round : null;
  const betting = rv?.phase === 'betting';
  const countdown = betting && rv ? Math.max(1, Math.ceil(rv.startsInMs / 1000)) : 0;
  const statusText = betting
    ? ar ? `● الرهان مفتوح · ${countdown}` : `● Betting · ${countdown}`
    : rv?.phase === 'running' || live
      ? ar ? '● الجولة جارية' : '● Round live'
      : crashed || rv?.phase === 'settling'
        ? ar ? '● انفجرت' : '● Crashed'
        : ar ? '● انتظار الجولة' : '● Waiting';

  return (
    <main className="crash-live-v6 relative flex min-h-[calc(100dvh-5rem)] w-full flex-col overflow-x-hidden rounded-3xl border border-amber-400/20 bg-[#07090f] text-white shadow-2xl">
      <div className="absolute inset-0 pointer-events-none opacity-40" style={{ backgroundImage: 'radial-gradient(circle at 50% 30%, rgba(34,110,170,.22), transparent 55%), linear-gradient(135deg, transparent 60%, rgba(212,165,70,.08))' }} />
      <header className="relative flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-7">
        <div>
          <p className="text-[10px] tracking-[.3em] text-amber-300/60">FORTRESS ORIGINALS</p>
          <h1 className="text-xl font-black">{ar ? 'كراش مباشر' : 'Live Crash'}</h1>
        </div>
        <div className="flex items-center gap-2">
        <button
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? (ar ? 'تشغيل الصوت' : 'Unmute') : ar ? 'كتم الصوت' : 'Mute'}
          className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white/60 hover:border-amber-300/50"
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <div className="rounded-xl border border-amber-300/20 bg-black/40 px-4 py-2 text-end">
          <p className="text-[10px] text-white/45">{ar ? 'رصيد الكازينو' : 'Casino balance'}</p>
          <p className="font-bold tabular-nums text-amber-300">{points(balance, lang)} ◈</p>
        </div>
        </div>
      </header>

      <div className="relative flex flex-1 flex-col lg:min-h-0 lg:flex-row">
      <section className="relative flex min-w-0 flex-1 flex-col justify-center px-3 py-3 sm:px-7">
        <div className="mb-3 flex items-center justify-between text-xs text-white/40">
          <span>{ar ? 'المضاعف المباشر' : 'Live multiplier'}</span>
          <span className={live ? 'text-emerald-300' : crashed || terminal ? 'text-rose-300' : 'text-white/35'}>{statusText}</span>
        </div>
        {history.length > 0 ? (
          <div
            aria-label={ar ? 'آخر الجولات' : 'Last rounds'}
            className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {history.map((h) => {
              const high = h.point >= 2;
              return (
                <span
                  key={h.id}
                  title={`${h.point.toFixed(2)}×`}
                  className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-black tabular-nums ${
                    high
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-red-500/40 bg-red-500/15 text-red-300'
                  }`}
                >
                  {h.point.toFixed(2)}×
                </span>
              );
            })}
          </div>
        ) : null}
        <div className="relative flex min-h-[190px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-sky-300/15 bg-gradient-to-b from-[#0b1930] via-[#0b1020] to-[#080a10]">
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

      <aside
        aria-label={ar ? 'خانات الرهان' : 'Bet slots'}
        className="relative w-full shrink-0 border-t border-white/10 bg-black/50 p-2 sm:p-3 lg:w-[340px] lg:border-s lg:border-t-0"
      >
        <div className="grid grid-cols-2 gap-2">
          {slots.map((slot, i) => {
            const isOwner = owner === i;
            const slotLive = live && isOwner;
            const quick = [50, 100, 250, 500, 1000].filter((n) => n >= minBet && n <= maxBet).slice(0, 3);
            return (
              <div
                key={i}
                onClick={() => setSelected(i)}
                className={`cursor-pointer rounded-2xl border p-2.5 transition ${
                  selected === i
                    ? 'border-red-500 bg-red-500/10 shadow-[0_0_0_1px_rgba(239,68,68,.35)]'
                    : 'border-white/10 bg-white/[.03] hover:border-white/25'
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className={`text-[11px] font-bold ${selected === i ? 'text-red-300' : 'text-white/45'}`}>
                    {ar ? `رهان ${i + 1}` : `Bet ${i + 1}`}
                  </span>
                  {slotLive ? (
                    <span className="text-[10px] font-bold text-emerald-300">● {ar ? 'جارية' : 'Live'}</span>
                  ) : null}
                </div>

                <input
                  aria-label={ar ? `قيمة الرهان ${i + 1}` : `Stake ${i + 1}`}
                  type="number"
                  min={minBet}
                  max={maxBet}
                  value={slot.stake}
                  disabled={slotLive || busy}
                  onChange={(e) => setStake(i, Number(e.target.value))}
                  className={`w-full rounded-lg border bg-black/40 px-2 py-2 text-sm font-bold tabular-nums outline-none ${
                    selected === i ? 'border-red-500/60 focus:border-red-400' : 'border-white/15 focus:border-amber-300'
                  }`}
                />

                <div className="mt-1.5 flex gap-1">
                  {quick.map((n) => (
                    <button
                      key={n}
                      disabled={slotLive || busy}
                      onClick={() => setStake(i, n)}
                      className="flex-1 rounded border border-white/10 py-1 text-[10px] text-white/60 hover:border-amber-300/50 disabled:opacity-40"
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <label className="mt-2 block text-[10px] text-white/40">{ar ? 'سحب تلقائي عند' : 'Auto cash-out at'}</label>
                <input
                  aria-label={ar ? `سحب تلقائي ${i + 1}` : `Auto cash-out ${i + 1}`}
                  inputMode="decimal"
                  value={slot.auto}
                  disabled={slotLive || busy}
                  onChange={(e) => setSlot(i, { auto: e.target.value.replace(/[^0-9.]/g, '').slice(0, 6) })}
                  placeholder="2.00×"
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-xs tabular-nums outline-none focus:border-amber-300"
                />

                {slotLive ? (
                  <button
                    ref={buttonRef}
                    onClick={cashOut}
                    disabled={busy}
                    className="mt-2 w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-black text-black shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                  >
                    {ar ? 'اسحب الآن' : 'CASH OUT'}
                  </button>
                ) : live ? (
                  <button
                    disabled
                    className="mt-2 w-full rounded-lg border border-white/10 py-2.5 text-[11px] text-white/35"
                  >
                    {ar ? 'مستني الجولة تخلص' : 'Waiting for this round'}
                  </button>
                ) : (
                  <button
                    onClick={() => void start(i)}
                    disabled={busy || !betting}
                    className={`mt-2 w-full rounded-lg py-2.5 text-sm font-black disabled:opacity-50 ${
                      selected === i
                        ? 'bg-gradient-to-r from-amber-300 to-yellow-500 text-black shadow-lg shadow-amber-500/20'
                        : 'border border-white/15 text-white/70'
                    }`}
                  >
                    {betting ? (ar ? `ارمِ الرهان · ${countdown}` : `PLACE BET · ${countdown}`) : ar ? 'استنى العدّ' : 'Wait for the count'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 pb-1 text-[10px] leading-relaxed text-white/35">
          {ar
            ? `الحدود: ${minBet} – ${maxBet} شريحة. شرائح ترفيهية بلا قيمة نقدية. السحب التلقائي شغّال والصفحة مفتوحة.`
            : `Limits: ${minBet}–${maxBet} chips. Entertainment chips, no cash value. Auto cash-out runs while this page is open.`}
        </p>
      </aside>
      </div>

      <footer className="relative border-t border-white/10 bg-black/60 px-4 py-3 sm:px-7">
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
            <button
              onClick={() => void start(selected)}
              className="rounded-lg border border-white/10 px-3 py-2 text-white/70"
            >
              {ar ? 'جولة جديدة' : 'New round'}
            </button>
          </div>
        )}
        {terminal && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={terminal.payout > 0 ? 'text-emerald-300' : 'text-rose-300'}>
              {ar ? 'النتيجة' : 'Result'}: {terminal.payout > 0 ? '+' : ''}
              {points(terminal.payout - terminal.bet, lang)} ◈
            </span>
            <span className="text-white/35">
              {ar ? 'نقطة الانفجار' : 'Crash point'}: {terminal.outcome.crashPoint?.toFixed(2) ?? '—'}×
            </span>
            <button
              onClick={() => {
                setRound(null);
                setError('');
                setOwner(null);
                ownerRef.current = null;
                autoTargetRef.current = null;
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
