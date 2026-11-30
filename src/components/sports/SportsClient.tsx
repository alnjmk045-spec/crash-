'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, fmt } from '@/lib/client';
import { cn } from '@/lib/utils';
import type { Lang } from '@/lib/i18n';

type Event = {
  id: string;
  league: string;
  leagueAr: string;
  homeTeam: string;
  awayTeam: string;
  startsAt: string;
  oddsHome: number;
  oddsDraw: number;
  oddsAway: number;
  status: 'SCHEDULED' | 'LIVE' | 'SETTLED' | 'CANCELLED';
  homeScore: number | null;
  awayScore: number | null;
};

type Prediction = {
  id: string;
  eventId: string;
  pick: 'HOME' | 'DRAW' | 'AWAY';
  stake: number;
  odds: number;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: number;
  createdAt: string;
  event?: { homeTeam: string; awayTeam: string; league: string } | null;
};

type Payload = {
  events: Event[];
  predictions: Prediction[];
  limits: { minStake: number; maxStake: number; maxOpenPerUser: number };
  demoOnly: boolean;
};

const TXT = {
  ar: {
    title: 'الرياضة',
    sub: 'رهانات تجريبية بالكامل — رصيد DEMO فقط، بلا أموال حقيقية.',
    all: 'الكل',
    live: 'مباشر',
    soon: 'قادم',
    home: '1',
    draw: 'X',
    away: '2',
    stake: 'مبلغ الرهان (DEMO)',
    place: 'تأكيد الرهان',
    placing: 'جارٍ…',
    slip: 'قسيمتك',
    myBets: 'رهاناتي',
    empty: 'لا توجد رهانات بعد.',
    demoBalance: 'رصيد DEMO',
    open: 'مفتوح',
    won: 'فائز',
    lost: 'خاسر',
    void: 'ملغى',
    pending: 'قيد الانتظار',
    min: 'أدنى',
    max: 'أقصى',
    openMax: 'أقصى رهانات مفتوحة',
    needPick: 'اختر نتيجة أولًا.',
    success: 'تم تسجيل الرهان',
    none: 'لا توجد مباريات متاحة الآن.',
    demoNote: 'الرهانات تُسوّى على الخادم عند انتهاء المباراة. الأرباح تُضاف إلى رصيد DEMO فقط.'
  },
  en: {
    title: 'Sports',
    sub: 'Fully demo betting — DEMO balance only, no real money.',
    all: 'All',
    live: 'Live',
    soon: 'Upcoming',
    home: '1',
    draw: 'X',
    away: '2',
    stake: 'Stake (DEMO)',
    place: 'Place prediction',
    placing: 'Placing…',
    slip: 'Your slip',
    myBets: 'My predictions',
    empty: 'No predictions yet.',
    demoBalance: 'DEMO balance',
    open: 'Open',
    won: 'Won',
    lost: 'Lost',
    void: 'Void',
    pending: 'Pending',
    min: 'Min',
    max: 'Max',
    openMax: 'Max open',
    needPick: 'Pick an outcome first.',
    success: 'Prediction placed',
    none: 'No fixtures available right now.',
    demoNote: 'Bets settle server-side when the match ends. Winnings are credited to the DEMO balance only.'
  }
} as const;

export function SportsClient({ lang }: { lang: Lang }) {
  const t = TXT[lang];
  const [data, setData] = useState<Payload | null>(null);
  const [demo, setDemo] = useState<number | null>(null);
  const [filter, setFilter] = useState<'all' | 'LIVE' | 'SCHEDULED'>('all');
  const [pick, setPick] = useState<{ event: Event; side: 'HOME' | 'DRAW' | 'AWAY' } | null>(null);
  const [stake, setStake] = useState(50);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [sports, wallet] = await Promise.all([
      api<Payload>('/api/sports').catch(() => null),
      api<{ balances: { DEMO: number } }>('/api/wallet').catch(() => null)
    ]);
    if (sports) setData(sports);
    if (wallet) setDemo(wallet.balances.DEMO);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const events = useMemo(() => {
    if (!data) return [];
    if (filter === 'all') return data.events;
    return data.events.filter((e) => e.status === filter);
  }, [data, filter]);

  const eventById = useMemo(() => new Map((data?.events ?? []).map((e) => [e.id, e])), [data]);

  async function place() {
    if (!pick) {
      setErr(t.needPick);
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await api('/api/sports/predict', {
        method: 'POST',
        json: { eventId: pick.event.id, pick: pick.side, stake }
      });
      setMsg(t.success);
      setPick(null);
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  }

  const oddsOf = (e: Event, side: 'HOME' | 'DRAW' | 'AWAY') =>
    side === 'HOME' ? e.oddsHome : side === 'DRAW' ? e.oddsDraw : e.oddsAway;

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-gradient-to-br from-[#141007] via-[#0d0b06] to-black p-6 sm:p-8">
        <div className="pointer-events-none absolute -end-16 -top-20 h-56 w-56 rounded-full bg-jade-500/15 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="chip-gold">{lang === 'ar' ? 'تجريبي بالكامل' : 'Demo only'}</span>
            <h1 className="mt-3 font-display text-4xl font-black text-white">{t.title}</h1>
            <p className="mt-2 max-w-xl text-sm text-white/60">{t.sub}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center">
            <p className="text-[10px] uppercase tracking-widest text-white/40">{t.demoBalance}</p>
            <p className="text-2xl font-black text-gold-300">{demo === null ? '—' : fmt(demo)}</p>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['all', t.all],
            ['LIVE', t.live],
            ['SCHEDULED', t.soon]
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-xs font-bold transition',
              filter === k
                ? 'border-gold-500/60 bg-gold-500/15 text-gold-200'
                : 'border-white/10 bg-white/[0.03] text-white/55 hover:text-white'
            )}
          >
            {label}
          </button>
        ))}
        {data && (
          <span className="ms-auto text-[11px] text-white/35">
            {t.min} {data.limits.minStake} · {t.max} {data.limits.maxStake} · {t.openMax} {data.limits.maxOpenPerUser}
          </span>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {!data ? (
            <p className="text-sm text-white/40">…</p>
          ) : events.length === 0 ? (
            <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-center text-sm text-white/45">{t.none}</p>
          ) : (
            events.map((e) => (
              <div key={e.id} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex items-center justify-between text-[11px] text-white/40">
                  <span>{lang === 'ar' ? e.leagueAr : e.league}</span>
                  <span className="flex items-center gap-2">
                    {e.status === 'LIVE' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-jade-400" />}
                    {new Date(e.startsAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-white">
                    {e.homeTeam} <span className="text-white/30">vs</span> {e.awayTeam}
                  </p>
                  {e.status === 'LIVE' && e.homeScore !== null && (
                    <span className="rounded-lg bg-jade-500/15 px-2 py-1 text-xs font-black text-jade-300">
                      {e.homeScore} - {e.awayScore}
                    </span>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(['HOME', 'DRAW', 'AWAY'] as const).map((side) => {
                    const active = pick?.event.id === e.id && pick.side === side;
                    return (
                      <button
                        key={side}
                        onClick={() => {
                          setPick({ event: e, side });
                          setErr(null);
                          setMsg(null);
                        }}
                        className={cn(
                          'flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition',
                          active
                            ? 'border-gold-500/70 bg-gold-500/15 text-gold-200'
                            : 'border-white/10 bg-black/25 text-white/65 hover:border-white/25'
                        )}
                      >
                        <span className="font-bold">{side === 'HOME' ? t.home : side === 'DRAW' ? t.draw : t.away}</span>
                        <span className="font-black text-gold-300">{oddsOf(e, side).toFixed(2)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-gold-500/25 bg-gold-500/[0.04] p-4">
            <h3 className="font-display text-sm font-black text-white">{t.slip}</h3>
            {pick ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-white/70">
                  {pick.event.homeTeam} vs {pick.event.awayTeam}
                </p>
                <p className="text-xs text-gold-300">
                  {pick.side === 'HOME' ? pick.event.homeTeam : pick.side === 'DRAW' ? (lang === 'ar' ? 'تعادل' : 'Draw') : pick.event.awayTeam} @{' '}
                  {oddsOf(pick.event, pick.side).toFixed(2)}
                </p>
                <label className="block text-[11px] text-white/45">{t.stake}</label>
                <input
                  type="number"
                  min={data?.limits.minStake ?? 10}
                  max={data?.limits.maxStake ?? 2000}
                  value={stake}
                  onChange={(e) => setStake(Number(e.target.value))}
                  className="input"
                />
                <p className="text-[11px] text-white/40">
                  {lang === 'ar' ? 'العائد المتوقع' : 'Potential return'}:{' '}
                  <b className="text-jade-300">{fmt(Math.round(stake * oddsOf(pick.event, pick.side)))}</b>
                </p>
                <button onClick={place} disabled={busy} className="btn-luxe h-10 w-full">
                  {busy ? t.placing : t.place}
                </button>
                {err && <p className="text-xs text-ruby-300">{err}</p>}
                {msg && <p className="text-xs text-jade-300">{msg}</p>}
              </div>
            ) : (
              <p className="mt-3 text-xs text-white/40">{t.needPick}</p>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
            <h3 className="font-display text-sm font-black text-white">{t.myBets}</h3>
            {(data?.predictions ?? []).length === 0 ? (
              <p className="mt-3 text-xs text-white/40">{t.empty}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data!.predictions.slice(0, 10).map((p) => {
                  const ev = eventById.get(p.eventId);
                  const label = p.status === 'PENDING' ? t.open : p.status === 'WON' ? t.won : p.status === 'LOST' ? t.lost : t.void;
                  return (
                    <li key={p.id} className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="truncate font-bold text-white/80">
                          {ev ? `${ev.homeTeam} - ${ev.awayTeam}` : p.eventId.slice(0, 8)}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-bold',
                            p.status === 'WON'
                              ? 'bg-jade-500/15 text-jade-300'
                              : p.status === 'LOST'
                                ? 'bg-ruby-500/15 text-ruby-300'
                                : 'bg-gold-500/15 text-gold-300'
                          )}
                        >
                          {label}
                        </span>
                      </div>
                      <div className="mt-1 flex justify-between text-white/45">
                        <span>
                          {p.pick} @ {p.odds.toFixed(2)}
                        </span>
                        <span>{fmt(p.stake)} DEMO</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <p className="text-center text-[11px] text-white/30">{t.demoNote}</p>
    </div>
  );
}
