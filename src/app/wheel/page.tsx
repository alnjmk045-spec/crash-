'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';

type Tier = { label: string; points: number; weight: number };
type Bonus = { day: number; points: number };
type State = {
  enabled: boolean;
  ready: boolean;
  tiers: Tier[];
  streakBonuses: Bonus[];
  day: string;
  canSpin: boolean;
  spunToday: { points: number; bonusPoints: number; tierIndex: number } | null;
  streak: number;
  nextStreak: number;
  nextBonus: number;
  nextResetAt: string;
};
type SpinResult = {
  day: string;
  tierIndex: number;
  points: number;
  bonusPoints: number;
  streak: number;
  rewardBalanceAfter: number | null;
};

const GOLD = ['#E6B53A', '#B98A1E', '#F3D27A', '#8A6410', '#D9A62E', '#A87B15'];

function remaining(iso: string): string {
  const ms = Math.max(0, new Date(iso).getTime() - Date.now());
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * The daily wheel.
 *
 * The spin is settled on the server before this screen moves: the request
 * returns the tier it landed on, and the ring only animates to it. Nothing here
 * decides a prize, and nothing here can be replayed into a second spin, because
 * the server holds one row per member per Cairo day.
 */
export default function WheelPage() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [rotation, setRotation] = useState(0);
  const [clock, setClock] = useState('');

  const load = useCallback(() => {
    setError(null);
    api<State>('/api/wheel')
      .then(setState)
      .catch((e) => setError(e?.message || 'تعذّر تحميل العجلة'));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    if (!state) return;
    const tick = () => setClock(remaining(state.nextResetAt));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [state]);

  const tiers = state?.tiers ?? [];
  const seg = tiers.length > 0 ? 360 / tiers.length : 0;

  const gradient = useMemo(() => {
    if (tiers.length === 0) return 'conic-gradient(#1a1a20, #1a1a20)';
    return `conic-gradient(${tiers
      .map((_, i) => `${GOLD[i % GOLD.length]} ${i * seg}deg ${(i + 1) * seg}deg`)
      .join(', ')})`;
  }, [tiers, seg]);

  async function spin() {
    if (!state?.canSpin || spinning) return;
    setSpinning(true);
    setError(null);
    try {
      const res = await api<SpinResult>('/api/wheel/spin', { method: 'POST' });
      // Land the chosen segment under the pointer: four full turns first, then
      // the segment's centre at the top. The result is already written.
      const centre = res.tierIndex * seg + seg / 2;
      setRotation((r) => r + 1440 + ((360 - centre) % 360));
      setResult(res);
      setTimeout(() => {
        setSpinning(false);
        load();
      }, 2600);
    } catch (e) {
      setSpinning(false);
      setError((e as Error)?.message || 'مش قادر يلف دلوقتي');
      load();
    }
  }

  if (error && !state) {
    return (
      <main className="container-fx py-10 text-center">
        <h1 className="heading text-xl">عجلة اليوم</h1>
        <p className="mt-3 text-sm text-white/60">{error}</p>
        <button type="button" className="btn btn-ghost mt-4 h-10 px-4 text-xs" onClick={load}>
          حاول تاني
        </button>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="container-fx py-10">
        <div className="skeleton mx-auto h-64 w-64 rounded-full" />
      </main>
    );
  }

  const closed = !state.enabled;
  const noPrizes = state.enabled && !state.ready;

  return (
    <main className="container-fx mx-auto max-w-md space-y-4 py-6 pb-28">
      <header className="text-center">
        <p className="eyebrow">كل يوم</p>
        <h1 className="display-lg mt-1 !text-2xl">عجلة اليوم</h1>
        <p className="lede mt-2 text-sm">
          لفة واحدة كل يوم بتوقيت القاهرة. الجايزة بتروح لرصيد مكافآت للكوزمتكس، مش فلوس.
        </p>
      </header>

      {closed || noPrizes ? (
        <div className="panel p-6 text-center">
          <p className="text-sm text-white/70">
            {closed ? 'العجلة مقفولة حاليًا.' : 'الجوايز لسه بتتحدد، والعجلة بتفتح أول ما تتحدد.'}
          </p>
          <Link href="/earn" className="btn btn-ghost mt-4 inline-flex h-10 items-center px-4 text-xs">
            رجوع لاكسب
          </Link>
        </div>
      ) : (
        <>
          {result ? (
            <div className="panel border-gold-500/30 p-3 text-center">
              <p className="text-[11px] text-white/50">كسبت النهارده</p>
              <p className="mt-0.5 font-display text-xl font-black gold-text" dir="ltr">
                {result.points + result.bonusPoints} <span className="text-[11px] font-bold">نقطة مكافآت</span>
              </p>
              <p className="mt-1 text-[10px] text-white/45">
                السلسلة بقت {result.streak} يوم · رصيد المكافآت {result.rewardBalanceAfter ?? 0}
              </p>
              <Link href="/store" className="btn btn-gold mt-2 inline-flex h-9 items-center px-3 text-[11px]">
                اصرفهم في المتجر
              </Link>
            </div>
          ) : state.spunToday ? (
            <div className="panel p-3 text-center">
              <p className="text-[11px] text-white/50">لفة النهارده خلصت</p>
              <p className="mt-0.5 font-display text-lg font-black gold-text" dir="ltr">
                {state.spunToday.points + state.spunToday.bonusPoints} نقطة مكافآت
              </p>
              <p className="mt-1 text-[10px] text-white/45">اللفة الجديدة بعد {clock}</p>
            </div>
          ) : null}

          <div className="relative mx-auto grid h-56 w-56 place-items-center">
            <span aria-hidden="true" className="absolute -top-1 z-10 h-0 w-0 border-x-8 border-t-[16px] border-x-transparent border-t-gold-300" />
            <div
              className="absolute inset-0 rounded-full border-4 border-gold-500/40 shadow-[0_0_60px_-10px_rgba(230,181,58,0.5)] transition-transform duration-[2400ms] ease-out"
              style={{ background: gradient, transform: `rotate(${rotation}deg)` }}
            >
              {tiers.map((t, i) => {
                const angle = i * seg + seg / 2;
                return (
                  <span
                    key={`${t.label}-${i}`}
                    className="absolute start-1/2 top-1/2 origin-top-left"
                    style={{ transform: `rotate(${angle - 90}deg) translate(66px, -50%)` }}
                  >
                    {/* Counter-rotated so the number reads level while the wheel rests. */}
                    <span className="block text-[11px] font-black text-ink-900" style={{ transform: `rotate(${90 - angle}deg)` }} dir="ltr">
                      {t.points}
                    </span>
                  </span>
                );
              })}
            </div>
            <div className="relative z-10 grid h-20 w-20 place-items-center rounded-full border border-gold-500/40 bg-ink-900 text-center">
              <span className="text-[9px] text-white/40">سلسلة</span>
              <span className="font-display text-lg font-black leading-none gold-text" dir="ltr">{state.streak}</span>
              <span className="text-[8px] text-white/30">يوم</span>
            </div>
          </div>


          {state.canSpin && (
            <button type="button" className="btn btn-gold h-12 w-full text-sm" onClick={spin} disabled={spinning}>
              {spinning ? 'بتلف…' : 'لف العجلة'}
            </button>
          )}

          <div className="panel p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/55">سلسلة أيامك</span>
              <span className="font-bold text-gold-200" dir="ltr">
                {state.streak}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">
              {state.nextBonus > 0
                ? `لفة النهارده بتوصل السلسلة لـ ${state.nextStreak} يوم، ومعاها ${state.nextBonus} نقطة بونص.`
                : `السلسلة بتزيد كل يوم تلف فيه. لو فوّت يوم، بترجع من الأول.`}
            </p>
            {state.streakBonuses.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {state.streakBonuses.map((b) => (
                  <li
                    key={b.day}
                    className={`rounded-full border px-2 py-1 text-[10px] ${
                      state.streak >= b.day
                        ? 'border-jade-400/40 bg-jade-400/10 text-jade-300'
                        : 'border-white/10 text-white/45'
                    }`}
                  >
                    يوم {b.day} · +{b.points}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-center text-[11px] leading-relaxed text-white/35">
            نقاط العجلة بتروح لرصيد المكافآت: بيتصرف على كوزمتكس المتجر بس، ومش بيتحوّل لجنيهات ولا بيتسحب ولا بيتحوّل للنقاط القابلة للصرف.
          </p>
        </>
      )}
    </main>
  );
}
