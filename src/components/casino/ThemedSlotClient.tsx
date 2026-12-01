'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import { sfx, soundEnabled, setSoundEnabled } from '@/lib/sfx';
import { OLYMPUS_ART, CRYSTAL_ART, Symbol, OlympusGod, CrystalOracle } from './ThemedSlotArt';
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
  ar: { spin: 'لف', spinning: 'جارٍ اللف...', bet: 'الرهان', chips: 'فيشة', win: 'ربحت', none: 'حظ أوفر', sound: 'الصوت', fair: 'بصمة البذرة', error: 'تعذّر تنفيذ الرهان', orb: 'صاعقة زيوس', burst: 'انفجار الكريستال', balance: 'رصيد الفيشات', pays: 'فيشات لعب فقط', big: 'فوز كبير!', mega: 'فوز أسطوري!', fs: 'لفات مجانية!' },
  en: { spin: 'SPIN', spinning: 'Spinning...', bet: 'Bet', chips: 'chips', win: 'You won', none: 'No win', sound: 'Sound', fair: 'Seed hash', error: 'Could not place the bet', orb: 'Zeus lightning', burst: 'Crystal burst', balance: 'Chip balance', pays: 'Play chips only', big: 'BIG WIN!', mega: 'MEGA WIN!', fs: 'FREE SPINS!' }
};

function randomGrid(kind: Kind): number[][] {
  const cols = kind === 'OLYMPUS' ? OLYMPUS_COLS : CRYSTAL_REELS;
  const rows = kind === 'OLYMPUS' ? OLYMPUS_ROWS : CRYSTAL_ROWS;
  const n = kind === 'OLYMPUS' ? 8 : 6;
  return Array.from({ length: cols }, () => Array.from({ length: rows }, () => Math.floor(Math.random() * n)));
}

const COINS = Array.from({ length: 16 }, (_, i) => ({
  left: 4 + ((i * 61) % 92),
  delay: (i % 8) * 0.12,
  size: 10 + ((i * 7) % 12),
  dur: 1.6 + (i % 5) * 0.22
}));

const SHARDS = Array.from({ length: 12 }, (_, i) => ({
  left: 8 + ((i * 71) % 84),
  delay: (i % 6) * 0.09,
  rot: (i * 47) % 360,
  dur: 1.1 + (i % 4) * 0.18
}));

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
  const [celebrate, setCelebrate] = useState<'' | 'big' | 'mega' | 'fs'>('');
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
      else
        timers.current.push(
          window.setTimeout(() => {
            setFsIdx(-1);
            sfx.win(res.multiplier);
            if (fsTotal >= res.bet * 10) {
              setCelebrate(fsTotal >= res.bet * 25 ? 'mega' : 'big');
              timers.current.push(window.setTimeout(() => setCelebrate(''), 3600));
            }
          }, 1500)
        );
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
    setCelebrate('');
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
          const fs = (r.outcome.freeSpins as FS[] | undefined) ?? [];
          if (fs.length) {
            setFlash(true);
            sfx.thunder();
            setCelebrate('fs');
            timers.current.push(window.setTimeout(() => setFlash(false), 900));
            timers.current.push(window.setTimeout(() => setCelebrate(''), 1600));
          } else if (oly && ob.length) {
            setFlash(true);
            sfx.thunder();
            timers.current.push(window.setTimeout(() => setFlash(false), 900));
          } else if (!oly && (r.outcome.burst as number) > 1) {
            sfx.chime(4);
          }
          if (r.payout > r.bet) {
            sfx.win(r.multiplier);
            if (!fs.length && r.payout >= r.bet * 10) {
              setCelebrate(r.payout >= r.bet * 25 ? 'mega' : 'big');
              timers.current.push(window.setTimeout(() => setCelebrate(''), 3600));
            }
          } else if (r.payout === 0) sfx.lose();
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
        @keyframes tsl-drift{0%{transform:translateX(-12%)}100%{transform:translateX(112%)}}
        @keyframes tsl-storm{0%,88%,100%{opacity:0}90%{opacity:.85}92%{opacity:.15}94%{opacity:.7}96%{opacity:0}}
        @keyframes tsl-ember{0%{transform:translateY(0);opacity:0}12%{opacity:.9}100%{transform:translateY(-140px);opacity:0}}
        @keyframes tsl-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
        @keyframes tsl-rays{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
        @keyframes tsl-pop{0%{transform:scale(.3);opacity:0}55%{transform:scale(1.12);opacity:1}75%{transform:scale(.96)}100%{transform:scale(1)}}
        @keyframes tsl-coin{0%{transform:translateY(-30px) rotate(0);opacity:0}12%{opacity:1}100%{transform:translateY(340px) rotate(540deg);opacity:0}}
        @keyframes tsl-shard{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--dx),190px) rotate(340deg);opacity:0}}
        @keyframes tsl-beam{0%,100%{opacity:.05;transform:rotate(-8deg)}50%{opacity:.16;transform:rotate(8deg)}}
        @keyframes tsl-glowpulse{0%,100%{opacity:.55}50%{opacity:1}}
        .tsl-drop{animation:tsl-drop .32s ease-out}
        .tsl-win{animation:tsl-pulse 1s ease-in-out infinite}
        .tsl-spin{filter:blur(1.5px);opacity:.75}
        .tsl-cloud{animation:tsl-drift linear infinite}
        .tsl-storm{animation:tsl-storm 7s linear infinite}
        .tsl-ember{animation:tsl-ember linear infinite}
        .tsl-float{animation:tsl-float 4.5s ease-in-out infinite}
        .tsl-godbolt{animation:tsl-glowpulse 2.4s ease-in-out infinite}
        .tsl-orb{animation:tsl-glowpulse 2.8s ease-in-out infinite}
        .tsl-rays{animation:tsl-rays 14s linear infinite;transform-origin:center}
        .tsl-pop{animation:tsl-pop .45s cubic-bezier(.2,1.4,.4,1) both}
        .tsl-coin{animation:tsl-coin linear both}
        .tsl-shard{animation:tsl-shard ease-in both}
        .tsl-beam{animation:tsl-beam 9s ease-in-out infinite;transform-origin:top center}
      `}</style>
      <div
        className="relative overflow-hidden rounded-3xl border border-gold-500/30 p-3 sm:p-5"
        style={{
          background: oly
            ? 'radial-gradient(120% 90% at 50% 0%, #2c4aa8 0%, #101c4e 42%, #05060f 100%)'
            : 'radial-gradient(120% 90% at 50% 0%, #5a2aa8 0%, #220f52 42%, #06040f 100%)'
        }}
      >
        {/* animated background layers */}
        {oly ? (
          <>
            {/* temple silhouette */}
            <svg className="pointer-events-none absolute bottom-0 left-0 w-full opacity-50" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true" style={{ height: '34%' }}>
              <g fill="#070b1d">
                <path d="M0 120 V70 H18 V120 Z M30 120 V52 H34 V46 H38 V52 H42 V120 Z M60 120 V52 H64 V46 H68 V52 H72 V120 Z M24 52 L48 34 L78 52 Z" />
                <path d="M322 120 V52 H326 V46 H330 V52 H334 V120 Z M352 120 V52 H356 V46 H360 V52 H364 V120 Z M316 52 L340 34 L370 52 Z M382 120 V70 H400 V120 Z" />
                <path d="M120 120 C150 84 250 84 280 120 Z" opacity="0.85" />
              </g>
            </svg>
            {/* drifting clouds */}
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="tsl-cloud pointer-events-none absolute rounded-full"
                style={{
                  top: `${6 + i * 9}%`,
                  width: 150 + i * 40,
                  height: 34 + i * 8,
                  background: 'radial-gradient(closest-side, rgba(180,200,255,.20), transparent)',
                  filter: 'blur(6px)',
                  animationDuration: `${38 + i * 17}s`,
                  animationDelay: `${-i * 12}s`
                }}
              />
            ))}
            {/* background lightning */}
            <div className="tsl-storm pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(200,225,255,.9), rgba(120,160,255,.25) 60%, transparent)' }} />
            {/* rising embers */}
            {Array.from({ length: 8 }, (_, i) => (
              <span
                key={i}
                className="tsl-ember pointer-events-none absolute bottom-6 rounded-full bg-gold-300"
                style={{ left: `${8 + ((i * 83) % 84)}%`, width: 3, height: 3, animationDuration: `${5 + (i % 4) * 2}s`, animationDelay: `${i * 0.9}s`, boxShadow: '0 0 6px 1px rgba(246,213,106,.8)' }}
              />
            ))}
          </>
        ) : (
          <>
            {/* cave crystal clusters */}
            <svg className="pointer-events-none absolute bottom-0 left-0 w-full opacity-60" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true" style={{ height: '30%' }}>
              <g>
                <path d="M8 100 L26 40 L44 100 Z" fill="#2a1660" stroke="#7a4cff" strokeOpacity=".5" />
                <path d="M38 100 L52 62 L66 100 Z" fill="#3a1a78" stroke="#9a5cff" strokeOpacity=".45" />
                <path d="M336 100 L352 48 L370 100 Z" fill="#2a1660" stroke="#7a4cff" strokeOpacity=".5" />
                <path d="M366 100 L380 66 L394 100 Z" fill="#3a1a78" stroke="#9a5cff" strokeOpacity=".45" />
                <path d="M150 100 L162 76 L174 100 Z" fill="#241258" stroke="#7a4cff" strokeOpacity=".3" />
                <path d="M230 100 L242 76 L254 100 Z" fill="#241258" stroke="#7a4cff" strokeOpacity=".3" />
              </g>
            </svg>
            {/* light beams */}
            {[0, 1].map((i) => (
              <div
                key={i}
                className="tsl-beam pointer-events-none absolute -top-10 h-[130%] w-24"
                style={{ left: i ? '62%' : '18%', background: 'linear-gradient(180deg, rgba(216,180,255,.5), transparent 75%)', filter: 'blur(10px)', animationDelay: `${i * 3.5}s` }}
              />
            ))}
            {/* twinkles */}
            {Array.from({ length: 18 }, (_, i) => (
              <svg key={i} className="pointer-events-none absolute" width="8" height="8" style={{ left: `${(i * 53) % 100}%`, top: `${(i * 37) % 100}%`, animation: `tsl-twinkle ${2 + (i % 4)}s ${i * 0.2}s infinite` }}>
                <path d="M4 0 L5 3 L8 4 L5 5 L4 8 L3 5 L0 4 L3 3 Z" fill="#e9d5ff" />
              </svg>
            ))}
          </>
        )}

        {flash && <div className="pointer-events-none absolute inset-0 z-20 bg-white" style={{ animation: 'tsl-flash .9s ease-out forwards' }} />}


        <div className="relative z-10 mb-3 flex items-center justify-between text-xs text-white/70">
          <span>
            {t.balance}: <b className="text-gold-300">{balance.toLocaleString('en-US')}</b>
          </span>
          <button
            type="button"
            className="rounded-full border border-white/20 bg-black/40 px-3 py-1 hover:bg-white/10"
            aria-pressed={sound}
            onClick={() => {
              setSoundEnabled(!sound);
              setSound(!sound);
            }}
          >
            {t.sound}: {sound ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* hero strip: painted character + game title */}
        <div className="relative z-10 mb-2 flex items-end justify-between">
          <div className={cn('pb-1', oly ? '' : 'order-2 text-right')}>
            <p className="font-display text-xl font-black text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.8)] sm:text-2xl">
              {oly ? 'Olympus Thunder' : 'Crystal Cascade'}
            </p>
            <p className={cn('text-[11px] font-bold', oly ? 'text-sky-300' : 'text-fuchsia-300')}>
              {oly ? (lang === 'ar' ? 'غضب الآلهة · صواعق حتى ١٠٠×' : 'Wrath of the gods · bolts up to 100x') : lang === 'ar' ? '٢٤٣ طريقة · انفجار الكريستال' : '243 ways · crystal burst'}
            </p>
          </div>
          <div className={cn('tsl-float pointer-events-none -mb-1 w-24 shrink-0 sm:w-28', oly ? '' : 'order-1')}>
            {oly ? <OlympusGod className="h-auto w-full drop-shadow-[0_0_18px_rgba(88,180,255,.45)]" /> : <CrystalOracle className="h-auto w-full drop-shadow-[0_0_18px_rgba(180,120,255,.45)]" />}
          </div>
        </div>

        <div className={cn('relative z-10 mx-auto flex w-fit gap-1 rounded-2xl border-2 border-gold-500/50 bg-black/55 p-2 shadow-[0_0_40px_rgba(240,205,92,.15)]')}>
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
              {fsPlaying && fsRun > 0 && (
                <span className="ms-3 text-gold-300">
                  {lang === 'ar' ? 'المضاعف' : 'Multiplier'} ×{fsRun}
                </span>
              )}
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

        {/* win celebration overlay */}
        {celebrate && (
          <div className="absolute inset-0 z-30 grid place-items-center overflow-hidden rounded-3xl bg-black/70" onClick={() => setCelebrate('')}>
            <svg className="tsl-rays pointer-events-none absolute h-[560px] w-[560px] opacity-50" viewBox="0 0 200 200" aria-hidden="true">
              <defs>
                <radialGradient id="tsl-ray-g" cx="0.5" cy="0.5" r="0.5">
                  <stop offset="0" stopColor={celebrate === 'fs' ? '#7fd0ff' : oly ? '#ffe97a' : '#d8b4ff'} stopOpacity="0.9" />
                  <stop offset="1" stopColor={celebrate === 'fs' ? '#7fd0ff' : oly ? '#ffe97a' : '#d8b4ff'} stopOpacity="0" />
                </radialGradient>
              </defs>
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d="M100 100 L92 0 H108 Z" fill="url(#tsl-ray-g)" transform={`rotate(${i * 30} 100 100)`} />
              ))}
            </svg>
            {celebrate !== 'fs' &&
              (oly
                ? COINS.map((c, i) => (
                    <span
                      key={i}
                      className="tsl-coin pointer-events-none absolute top-0 rounded-full"
                      style={{
                        left: `${c.left}%`,
                        width: c.size,
                        height: c.size,
                        animationDuration: `${c.dur}s`,
                        animationDelay: `${c.delay}s`,
                        background: 'radial-gradient(circle at 35% 30%, #fff6c8, #f6d56a 45%, #a8791c)',
                        boxShadow: '0 0 6px rgba(246,213,106,.9)'
                      }}
                    />
                  ))
                : SHARDS.map((s, i) => (
                    <span
                      key={i}
                      className="tsl-shard pointer-events-none absolute top-6"
                      style={
                        {
                          left: `${s.left}%`,
                          width: 0,
                          height: 0,
                          borderLeft: '6px solid transparent',
                          borderRight: '6px solid transparent',
                          borderBottom: '14px solid rgba(216,180,255,.95)',
                          animationDuration: `${s.dur}s`,
                          animationDelay: `${s.delay}s`,
                          '--dx': `${(s.rot % 60) - 30}px`,
                          filter: 'drop-shadow(0 0 4px rgba(180,120,255,.8))'
                        } as React.CSSProperties
                      }
                    />
                  )))}
            <div className="tsl-pop relative text-center">
              <p
                className={cn('font-display text-4xl font-black tracking-wide sm:text-5xl', celebrate === 'fs' ? 'text-sky-200' : 'text-gold-300')}
                style={{ textShadow: celebrate === 'fs' ? '0 0 24px rgba(127,208,255,.9)' : oly ? '0 0 24px rgba(255,233,122,.9)' : '0 0 24px rgba(216,180,255,.9)' }}
              >
                {celebrate === 'fs' ? t.fs : celebrate === 'mega' ? t.mega : t.big}
              </p>
              {res && celebrate !== 'fs' && (
                <p className="mt-1 font-display text-2xl font-black text-white">
                  {(celebrate === 'mega' || celebrate === 'big') && fsTotal > 0 ? fsTotal * res.bet : res.payout} {t.chips}
                </p>
              )}
            </div>
          </div>
        )}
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
