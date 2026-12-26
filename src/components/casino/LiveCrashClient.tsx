'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiClientError, fmt } from '@/lib/client';

type Started = { status: 'active'; betId: string; bet: number; balance: number; startedAt: number; serverSeedHash: string; clientSeed: string; nonce: number };
type Settled = { status: 'settled'; balance: number; bet: number; payout: number; multiplier: number; outcome?: { crashPoint?: number; serverSeed?: string; serverSeedHash?: string; clientSeed?: string; nonce?: number } };
type Active = { status: 'active'; balance: number; bet: number; startedAt: number };
type RoundState = Started | Settled | Active;

const RATE = 0.12;

export default function LiveCrashClient({ initialBalance, minBet, maxBet, lang = 'ar' }: {
  initialBalance: number; minBet: number; maxBet: number; lang?: 'ar' | 'en';
}) {
  const ar = lang === 'ar';
  const [balance, setBalance] = useState(initialBalance);
  const [bet, setBet] = useState(Math.max(minBet, 50));
  const [round, setRound] = useState<RoundState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  const startedAt = round && 'startedAt' in round ? round.startedAt : null;
  const active = !!round && round.status !== 'settled';
  const elapsed = startedAt ? Math.max(0, now - startedAt) : 0;
  const multiplier = active ? Math.max(1, Math.floor(Math.exp(RATE * elapsed / 1000) * 100) / 100) : 1;
  const terminal = round?.status === 'settled' ? round : null;
  const endpoint = terminal ? (terminal.payout > 0 ? terminal.multiplier : terminal.outcome?.crashPoint ?? 1) : multiplier;
  const displayMultiplier = terminal ? endpoint : multiplier;
  const points = useMemo(() => {
    const count = 36;
    if (terminal) {
      const endLog = Math.log(Math.max(1, endpoint));
      return Array.from({ length: count + 1 }, (_, i) => [i / count, Math.exp(endLog * i / count)] as [number, number]);
    }
    if (!startedAt || !active) return [[0, 1] as [number, number]];
    const duration = Math.max(1, now - startedAt);
    return Array.from({ length: count + 1 }, (_, i) => {
      const t = duration * i / count;
      return [i / count, Math.exp(RATE * t / 1000)] as [number, number];
    });
  }, [startedAt, active, now, terminal, endpoint]);
  const top = Math.max(2, Math.min(30, displayMultiplier * 1.25));
  const path = points.map(([x, m], i) => `${i ? 'L' : 'M'}${24 + x * 920},${300 - (Math.min(m, top) - 1) / (top - 1) * 250}`).join(' ');

  const refresh = useCallback(async (betId: string) => {
    try {
      const result = await api<Active | Settled>(`/api/casino/crash/${betId}`);
      setBalance(result.balance);
      if (result.status === 'settled') {
        setRound(result);
      } else {
        setRound((current) => current && 'betId' in current ? { ...current, startedAt: result.startedAt, balance: result.balance } : result);
      }
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : (ar ? 'تعذر تحديث الجولة' : 'Could not refresh round'));
    }
  }, [ar]);

  useEffect(() => {
    let mounted = true;
    api<Started | { status: 'none' }>('/api/casino/crash/active')
      .then((r) => { if (mounted && r.status === 'active') { setRound(r); setBalance(r.balance); } })
      .catch(() => undefined);
    return () => { mounted = false; };
  }, []);

  const activeBetId = round && 'betId' in round ? round.betId : null;
  useEffect(() => {
    if (!active || !activeBetId) return;
    const id = activeBetId;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      void refresh(id);
    }, 900);
    return () => window.clearInterval(timer);
  }, [active, activeBetId, refresh]);

  async function start() {
    setBusy(true); setError('');
    try {
      const result = await api<Started>('/api/casino/crash/start', {
        method: 'POST', json: { bet, requestId: crypto.randomUUID() }
      });
      setBalance(result.balance);
      setRound(result);
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : (ar ? 'تعذر بدء الجولة' : 'Could not start round'));
    } finally { setBusy(false); }
  }

  async function cashOut() {
    if (!round || !('betId' in round) || !active) return;
    setBusy(true); setError('');
    try {
      const result = await api<Settled>('/api/casino/crash/cashout', {
        method: 'POST', json: { betId: round.betId }
      });
      setBalance(result.balance);
      setRound(result);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : (ar ? 'تعذر السحب' : 'Cash out failed'));
      if (round && 'betId' in round) void refresh(round.betId);
    } finally { setBusy(false); }
  }

  const setQuickBet = (value: number) => setBet(Math.max(minBet, Math.min(maxBet, value)));

  return (
    <main className="crash-live-v6 relative flex min-h-[calc(100dvh-5rem)] w-full flex-col overflow-hidden rounded-3xl border border-amber-400/20 bg-[#07090f] text-white shadow-2xl">
      <div className="absolute inset-0 pointer-events-none opacity-40" style={{ backgroundImage: 'radial-gradient(circle at 50% 30%, rgba(34,110,170,.22), transparent 55%), linear-gradient(135deg, transparent 60%, rgba(212,165,70,.08))' }} />
      <header className="relative flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-7">
        <div><p className="text-[10px] tracking-[.3em] text-amber-300/60">FORTRESS ORIGINALS</p><h1 className="text-xl font-black">{ar ? 'كراش مباشر' : 'Live Crash'}</h1></div>
        <div className="rounded-xl border border-amber-300/20 bg-black/40 px-4 py-2 text-end"><p className="text-[10px] text-white/45">{ar ? 'رصيد الكازينو' : 'Casino balance'}</p><p className="font-bold tabular-nums text-amber-300">{fmt(balance)} ◈</p></div>
      </header>

      <section className="relative flex flex-1 flex-col justify-center px-3 py-5 sm:px-7">
        <div className="mb-3 flex items-center justify-between text-xs text-white/40"><span>{ar ? 'المضاعف المباشر' : 'Live multiplier'}</span><span className={active ? 'text-emerald-300' : 'text-white/35'}>{active ? (ar ? '● الجولة جارية' : '● Round live') : (ar ? '● انتظار الجولة' : '● Waiting')}</span></div>
        <div className="relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-sky-300/15 bg-gradient-to-b from-[#0b1930] via-[#0b1020] to-[#080a10]">
          <div className="z-10 text-center">
            <div className={`font-black tabular-nums leading-none ${terminal ? terminal.payout > 0 ? 'text-emerald-300' : 'text-rose-400' : 'text-white'}`} style={{fontSize:'clamp(3.5rem,12vw,8rem)'}}>
              {terminal ? `${displayMultiplier.toFixed(2)}×` : active ? `${multiplier.toFixed(2)}×` : '1.00×'}
            </div>
            {terminal && <p className="mt-3 text-sm font-bold">{terminal.payout > 0 ? (ar ? 'تم السحب بنجاح' : 'Cashed out') : (ar ? 'انفجرت الجولة' : 'Round crashed')}</p>}
          </div>
          <svg viewBox="0 0 960 330" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[75%] w-full">
            <defs><linearGradient id="live-crash-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#38bdf8" stopOpacity=".28"/><stop offset="100%" stopColor="#38bdf8" stopOpacity="0"/></linearGradient></defs>
            <path d={`${path} L944 310 L24 310 Z`} fill="url(#live-crash-fill)"/>
            <path d={path} fill="none" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round"/>
            {active && <text x="930" y="36" textAnchor="end" fill="#f5d78e" fontSize="18">🚀</text>}
          </svg>
        </div>
      </section>

      <footer className="relative border-t border-white/10 bg-black/60 p-4 sm:px-7">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label className="mb-2 block text-xs text-white/50">{ar ? 'قيمة الرهان' : 'Stake'}</label>
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label={ar ? 'قيمة الرهان' : 'Stake'} type="number" min={minBet} max={maxBet} value={bet} disabled={active || busy} onChange={(e) => setQuickBet(Number(e.target.value) || minBet)} className="w-28 rounded-xl border border-white/15 bg-white/5 px-3 py-3 font-bold outline-none focus:border-amber-300"/>
              {[50,100,250,500,1000].filter((n) => n >= minBet && n <= maxBet).map((n) => <button key={n} disabled={active || busy} onClick={() => setQuickBet(n)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70 hover:border-amber-300/50 disabled:opacity-40">{n}</button>)}
            </div>
            <p className="mt-2 text-[10px] text-white/35">{ar ? `الحدود: ${minBet} – ${maxBet} شريحة. الرصيد ترفيهي بلا قيمة نقدية.` : `Limits: ${minBet}–${maxBet} chips. Entertainment chips have no cash value.`}</p>
          </div>
          {active ? <button onClick={cashOut} disabled={busy} className="min-h-14 rounded-xl bg-emerald-500 px-8 text-lg font-black text-black shadow-lg shadow-emerald-500/20 disabled:opacity-50">{busy ? '…' : (ar ? `اسحب الآن · ${(bet * multiplier).toFixed(0)}` : `CASH OUT · ${(bet * multiplier).toFixed(0)}`)}</button> : <button onClick={start} disabled={busy || !!terminal} className="min-h-14 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 px-8 text-lg font-black text-black shadow-lg shadow-amber-500/20 disabled:opacity-50">{busy ? '…' : (ar ? 'ابدأ الجولة' : 'START ROUND')}</button>}
        </div>
        {error && <p role="alert" className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
        {terminal && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs"><span className={terminal.payout > 0 ? 'text-emerald-300' : 'text-rose-300'}>{ar ? 'النتيجة' : 'Result'}: {terminal.payout > 0 ? '+' : ''}{fmt(terminal.payout - terminal.bet)} ◈</span><span className="text-white/35">{ar ? 'نقطة الانفجار' : 'Crash point'}: {terminal.outcome?.crashPoint?.toFixed(2) ?? '—'}×</span><button onClick={() => { setRound(null); setError(''); }} className="rounded-lg border border-white/10 px-3 py-2 text-white/70">{ar ? 'جولة جديدة' : 'New round'}</button></div>}
        {terminal?.outcome?.serverSeed && <p className="mt-2 break-all text-[10px] text-white/30">{ar ? 'بذرة الجولة المكشوفة:' : 'Revealed server seed:'} {terminal.outcome.serverSeed}</p>}
      </footer>
    </main>
  );
}
