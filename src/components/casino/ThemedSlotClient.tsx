'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import { sfx, soundEnabled, setSoundEnabled } from '@/lib/sfx';
import { OLYMPUS_ART, CRYSTAL_ART, Symbol } from './ThemedSlotArt';
import { OLYMPUS_COLS, OLYMPUS_ROWS, CRYSTAL_REELS, CRYSTAL_ROWS } from '@/lib/casino/themedSlots';

type Kind = 'OLYMPUS' | 'CRYSTAL';
type Res = {
  betId: string;
  bet: number;
  payout: number;
  multiplier: number;
  balance: number;
  outcome: Record<string, any>;
  detailAr: string;
  detailEn: string;
};

const T = {
  ar: { spin: 'لف', spinning: 'جارٍ اللف...', bet: 'الرهان', chips: 'فيشة', win: 'ربحت', none: 'حظ أوفر', sound: 'الصوت', fair: 'بصمة البذرة', error: 'تعذّر تنفيذ الرهان', orb: 'صاعقة زيوس', burst: 'انفجار الكريستال', balance: 'رصيد الفيشات', pays: 'فيشات لعب فقط' },
  en: { spin: 'SPIN', spinning: 'Spinning...', bet: 'Bet', chips: 'chips', win: 'You won', none: 'No win', sound: 'Sound', fair: 'Seed hash', error: 'Could not place the bet', orb: 'Zeus lightning', burst: 'Crystal burst', balance: 'Chip balance', pays: 'Play chips only' }
};

function randomGrid(kind: Kind): number[][] {
  const cols = kind === 'OLYMPUS' ? OLYMPUS_COLS : CRYSTAL_REELS;
  const rows = kind === 'OLYMPUS' ? OLYMPUS_ROWS : CRYSTAL_ROWS;
  const n = kind === 'OLYMPUS' ? 8 : 6;
  return Array.from({ length: cols }, () => Array.from({ length: rows }, () => Math.floor(Math.random() * n)));
}

export default function ThemedSlotClient({
  kind,
  initialBalance,
  limits,
  seedHash,
  lang
}: {
  kind: Kind;
  initialBalance: number;
  limits: { minBet: number; maxBet: number };
  seedHash: string;
  clientSeed: string;
  lang: 'ar' | 'en';
}) {
  const t = T[lang];
  const oly = kind === 'OLYMPUS';
  const art = oly ? OLYMPUS_ART : CRYSTAL_ART;
  const [balance, setBalance] = useState(initialBalance);
  const [bet, setBet] = useState(Math.max(limits.minBet, 50));
  const [grid, setGrid] = useState<number[][]>(() => (oly ? Array.from({ length: OLYMPUS_COLS }, (_, c) => Array.from({ length: OLYMPUS_ROWS }, (_, r) => (c * 3 + r * 5) % 8)) : Array.from({ length: CRYSTAL_REELS }, (_, c) => Array.from({ length: CRYSTAL_ROWS }, (_, r) => (c + r * 2) % 6))));
  const [stopped, setStopped] = useState(99);
  const [spinning, setSpinning] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [error, setError] = useState('');
  const [sound, setSound] = useState(true);
  const [flash, setFlash] = useState(false);
  const [fsIdx, setFsIdx] = useState(-1); // -1 = not playing free spins
  const [fsRun, setFsRun] = useState(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setSound(soundEnabled());
    return () => timers.current.forEach((x) => window.clearTimeout(x));
  }, []);

  // Free spins playback: one spin every 1.5s, then show the total.
  useEffect(() => {
    if (!res || freeSpins.length === 0 || spinning) return;
    let i = 0;
    setFsIdx(0);
    const step = () => {
      const sp = freeSpins[i];
      if (!sp) return;
      setGrid(sp.grid);
      setFsIdx(i);
      setFsRun(sp.accMult);
      sfx.reelStop();
      if (sp.orbs.length) {
        setFlash(true);
        sfx.thunder();
        timers.current.push(window.setTimeout(() => setFlash(false), 700));
      } else if (sp.win > 0) sfx.chime(i % 6);
      i++;
      if (i < freeSpins.length) timers.current.push(window.setTimeout(step, 1500));
      else timers.current.push(window.setTimeout(() => { setFsIdx(-1); sfx.win(res.multiplier); }, 1500));
    };
    timers.current.push(window.setTimeout(step, 1200));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [res, spinning]);

  const cols = grid.length;
  type FS = { grid: number[][]; orbs: number[]; accMult: number; win: number };
  const freeSpins = (res?.outcome.freeSpins as FS[] | undefined) ?? [];
  const fsPlaying = fsIdx >= 0 && fsIdx < freeSpins.length;
  const winSymbols = new Set<number>(
    (fsPlaying ? [] : ((res?.outcome.wins as { symbol: number }[] | undefined) ?? [])).map((w) => w.symbol)
  );
  const fsTotal = (res?.outcome.freeSpinsTotal as number | undefined) ?? 0;
  const orbs = (res?.outcome.orbs as number[] | undefined) ?? [];
  const burst = (res?.outcome.burst as number | undefined) ?? 1;

  async function spin() {
    if (spinning) return;
    setError('');
    setRes(null);
    setSpinning(true);
    setStopped(-1);
    sfx.chip();
    sfx.spin();
    const ticker = window.setInterval(() => setGrid((g) => g.map((col, c) => (c > stopped_ref.current ? randomGrid(kind)[0].slice(0, col.length) : col))), 90);
    try {
      const r = await api<Res>('/api/casino/bet', { method: 'POST', json: { game: kind, bet, params: {} } });
      const final = r.outcome.grid as number[][];
      for (let c = 0; c < cols; c++) {
        timers.current.push(
          window.setTimeout(() => {
            stopped_ref.current = c;
            setStopped(c);
            setGrid((g) => g.map((col, i) => (i === c ? final[c] : col)));
            sfx.reelStop();
          }, 450 + c * 220)
        );
      }
      timers.current.push(
        window.setTimeout(() => {
          window.clearInterval(ticker);
          stopped_ref.current = -1;
          setGrid(final);
          setStopped(99);
          setBalance(r.balance);
          setRes(r);
          setSpinning(false);
          const ob = (r.outcome.orbs as number[] | undefined) ?? [];
          if (oly && ob.length) {
            setFlash(true);
            sfx.thunder();
            timers.current.push(window.setTimeout(() => setFlash(false), 900));
          } else if (!oly && (r.outcome.burst as number) > 1) {
            sfx.chime(4);
          }
          if (r.payout > r.bet) sfx.win(r.multiplier);
          else if (r.payout === 0) sfx.lose();
        }, 450 + cols * 220 + 100)
      );
    } catch (e) {
      window.clearInterval(ticker);
      stopped_ref.current = -1;
      setSpinning(false);
      setStopped(99);
      setError(e instanceof ApiClientError ? e.message : t.error);
    }
  }
  const stopped_ref = useRef(-1);

  const cell = oly ? 'h-12 w-12 sm:h-16 sm:w-16' : 'h-16 w-16 sm:h-20 sm:w-20';
  const quick = [limits.minBet, 50, 100, 250, 500, 1000].filter((v, i, a) => v <= limits.maxBet && a.indexOf(v) === i);

  return (
    <div className="space-y-4" dir="ltr">
      <style>{`
        @keyframes tsl-drop{0%{transform:translateY(-120%);opacity:.2}70%{transform:translateY(8%)}100%{transform:translateY(0);opacity:1}}
        @keyframes tsl-pulse{0%,100%{filter:drop-shadow(0 0 2px #f6d56a)}50%{filter:drop-shadow(0 0 12px #fff2a8)}}
        @keyframes tsl-flash{0%{opacity:0}10%{opacity:.95}25%{opacity:.2}40%{opacity:.8}100%{opacity:0}}
        @keyframes tsl-twinkle{0%,100%{opacity:.15}50%{opacity:.9}}
        .tsl-drop{animation:tsl-drop .32s ease-out}
        .tsl-win{animation:tsl-pulse 1s ease-in-out infinite}
        .tsl-spin{filter:blur(1.5px);opacity:.75}
      `}</style>
      <div
        className="relative overflow-hidden rounded-3xl border border-gold-500/30 p-3 sm:p-5"
        style={{
          background: oly
            ? 'radial-gradient(120% 90% at 50% 0%, #27408f 0%, #0d1740 45%, #05060f 100%)'
            : 'radial-gradient(120% 90% at 50% 0%, #4a2a8f 0%, #1a0d40 45%, #06040f 100%)'
        }}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-60" aria-hidden="true">
          {oly ? (
            <g stroke="#e8dcb0" strokeOpacity=".15" strokeWidth="14">
              <path d="M6% 100% V30%M94% 100% V30%M20% 100% V50%M80% 100% V50%" />
            </g>
          ) : (
            Array.from({ length: 18 }, (_, i) => (
              <circle key={i} cx={`${(i * 53) % 100}%`} cy={`${(i * 37) % 100}%`} r="2" fill="#fff" style={{ animation: `tsl-twinkle ${2 + (i % 4)}s ${i * 0.2}s infinite` }} />
            ))
          )}
        </svg>
        {flash && <div className="pointer-events-none absolute inset-0 z-20 bg-white" style={{ animation: 'tsl-flash .9s ease-out forwards' }} />}

        <div className="relative z-10 mb-3 flex items-center justify-between text-xs text-white/70">
          <span>
            {t.balance}: <b className="text-gold-300">{balance.toLocaleString('en-US')}</b>
          </span>
          <button
            type="button"
            className="rounded-full border border-white/20 px-3 py-1 hover:bg-white/10"
            aria-pressed={sound}
            onClick={() => {
              setSoundEnabled(!sound);
              setSound(!sound);
            }}
          >
            {t.sound}: {sound ? "ON" : "OFF"}
          </button>
        </div>

        <div className="relative z-10 mx-auto flex w-fit gap-1 rounded-2xl border-2 border-gold-500/50 bg-black/50 p-2 shadow-[0_0_40px_rgba(240,205,92,.15)]">
          {grid.map((col, c) => (
            <div key={c} className="flex flex-col gap-1">
              {col.map((s, r) => {
                const isSpin = spinning && c > stopped;
                const hit = !spinning && res && (winSymbols.has(s) || (!oly && s === 6 && winSymbols.size > 0) || (oly && s === 8 && (res.outcome.scatterPay as number) > 0));
                return (
                  <div
                    key={`${c}-${r}-${isSpin ? 'x' : s}`}
                    data-cell
                    className={cn('grid place-items-center rounded-lg bg-white/5', cell, isSpin ? 'tsl-spin' : 'tsl-drop', hit && 'tsl-win bg-gold-500/15 ring-1 ring-gold-300/60')}
                  >
                    <Symbol node={art[s]} size={oly ? 44 : 62} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {oly && freeSpins.length > 0 && (
          <div className="relative z-10 mt-2 text-center">
            <p className="font-display text-lg font-black text-sky-200">
              {lang === 'ar' ? 'لفات مجانية' : 'FREE SPINS'} {fsPlaying ? `${fsIdx + 1}/${freeSpins.length}` : `${freeSpins.length}`}
              {fsPlaying && fsRun > 0 && <span className="ms-3 text-gold-300">{lang === 'ar' ? 'المضاعف' : 'Multiplier'} ×{fsRun}</span>}
            </p>
            {!fsPlaying && fsTotal > 0 && <p className="text-xs text-white/60">{lang === 'ar' ? 'مجموع اللفات المجانية' : 'Free spins total'}: {fsTotal}×</p>}
          </div>
        )}
        <div className="relative z-10 mt-3 min-h-[3.2rem] text-center">
          {res && (
            <div>
              <p className={cn('font-display text-xl font-black', res.payout > res.bet ? 'text-gold-300' : res.payout > 0 ? 'text-white' : 'text-white/50')}>
                {res.payout > 0 ? `${t.win} ${res.payout.toLocaleString('en-US')} ${t.chips} (${res.multiplier}×)` : t.none}
              </p>
              {oly && orbs.length > 0 && (
                <p className="text-sm text-sky-300">
                  {t.orb}: {orbs.map((o) => `${o}×`).join(' + ')}
                </p>
              )}
              {!oly && burst > 1 && <p className="text-sm text-fuchsia-300">{t.burst} {burst}×</p>}
            </div>
          )}
          {error && <p className="text-sm text-ruby-300">{error}</p>}
        </div>
      </div>

      <div className="casino-shell flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-white/50">{t.bet}</span>
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => setBet(q)} className={cn('bet-chip', bet === q && 'ring-1 ring-gold-300')}>
              {q}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={spinning || fsPlaying || bet > balance}
          onClick={() => void spin()}
          className="btn-gold rounded-xl px-8 py-3 text-base font-black text-black disabled:opacity-40"
        >
          {spinning ? t.spinning : t.spin}
        </button>
      </div>
      <p className="break-all text-center text-[10px] text-white/30">
        {t.fair}: {seedHash} · {t.pays}
      </p>
    </div>
  );
}
