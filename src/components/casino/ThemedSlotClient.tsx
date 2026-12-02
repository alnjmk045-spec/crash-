'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import { sfx, soundEnabled, setSoundEnabled } from '@/lib/sfx';
import { SkyScene, ReelFrame, ControlBar, cellStyle } from './SlotChrome';
import { OLYMPUS_ART, CRYSTAL_ART, Symbol, OlympusGod, CrystalOracle } from './ThemedSlotArt';
import { OLYMPUS_COLS, OLYMPUS_ROWS, CRYSTAL_REELS, CRYSTAL_ROWS, CRY_PAY, CRY_SCALE } from '@/lib/casino/themedSlots';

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
  ar: { spin: 'لف', spinning: 'جارٍ اللف...', bet: 'الرهان', chips: 'فيشة', win: 'ربحت', none: 'حظ أوفر', sound: 'الصوت', fair: 'بصمة البذرة', error: 'تعذّر تنفيذ الرهان', orb: 'صاعقة زيوس', burst: 'انفجار الكريستال', balance: 'رصيد الفيشات', pays: 'فيشات لعب فقط', big: 'فوز كبير!', mega: 'فوز أسطوري!', fs: 'لفات مجانية!', auto: 'تلقائي', turbo: 'سريع', hunt: 'صيد البونص', settings: 'الإعدادات', drops: 'ضربات الفوز', start: 'ابدأ', quick: 'لف سريع', intro: 'شاشة التعريف', close: 'إغلاق', stop: 'إيقاف', huntT: 'صيد البونص', huntD: 'لف تلقائي بفيشاتك حتى تنزل اللفات المجانية (حد أقصى ٥٠ لفة). بتدفع الرهان كل لفة، ومفيش شراء مباشر ولا تحويل لفلوس.', howOly: 'شبكة ٦×٥. رموز الآثار والجواهر بتدفع، صواعق زيوس بتضاعف الفوز، ورموز النشر بتفتح اللفات المجانية.', howCry: 'شبكة ٧×٧. اجمع ٥ جواهر أو أكتر من نفس اللون متلاصقة (أفقي أو رأسي) تكسب. الجواهر الفايزة بتختفي وجواهر جديدة بتنزل لحد ما مفيش تجمع. الرمز البديل بيكمل أي لون.', chipsOnly: 'فيشات لعب فقط، مفيش أي قيمة نقدية.', rules: 'القواعد', size: 'الحجم', ways: 'الدفع بالفيشات ×الرهان' },
  en: { spin: 'SPIN', spinning: 'Spinning...', bet: 'Bet', chips: 'chips', win: 'You won', none: 'No win', sound: 'Sound', fair: 'Seed hash', error: 'Could not place the bet', orb: 'Zeus lightning', burst: 'Crystal burst', balance: 'Chip balance', pays: 'Play chips only', big: 'BIG WIN!', mega: 'MEGA WIN!', fs: 'FREE SPINS!', auto: 'AUTO', turbo: 'TURBO', hunt: 'BONUS HUNT', settings: 'SETTINGS', drops: 'DROPS WIN', start: 'START', quick: 'Quick spin', intro: 'Intro screen', close: 'Close', stop: 'STOP', huntT: 'Bonus Hunt', huntD: 'Auto-spins with your chips until free spins trigger (max 50 spins). Each spin costs the bet. No direct purchase, no cash value.', howOly: '6x5 grid. Relic and gem symbols pay, Zeus bolts multiply wins, scatters trigger free spins.', howCry: '7x7 grid. Get 5 or more same-colour gems touching horizontally or vertically to win. Winning gems vanish and new gems drop in until no cluster is left. The wild completes any colour.', chipsOnly: 'Play chips only. No cash value.', rules: 'Rules', size: 'Size', ways: 'Pays x bet (chips)' }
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
  // Crystal engine order: ruby, amethyst, emerald, topaz, diamond, sapphire, wild.
  const art = oly ? OLYMPUS_ART : [1, 4, 2, 5, 0, 3, 6].map((i) => CRYSTAL_ART[i]);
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
  const [autoLeft, setAutoLeft] = useState(0);
  const [huntLeft, setHuntLeft] = useState(0);
  const [turbo, setTurbo] = useState(false);
  const [panel, setPanel] = useState<'' | 'settings' | 'hunt' | 'rules'>('');
  const [showIntro, setShowIntro] = useState(false);
  const [introOn, setIntroOn] = useState(true);
  const [fsDone, setFsDone] = useState(true);
  const speed = turbo ? 0.35 : 1;
  const [cryHit, setCryHit] = useState<Set<string>>(new Set());
  const [cryDrops, setCryDrops] = useState(0);
  const [cryBusy, setCryBusy] = useState(false);

  useEffect(() => {
    setSound(soundEnabled());
    try {
      const off = window.localStorage.getItem('fortress-slot-intro') === 'off';
      setIntroOn(!off);
      setShowIntro(!off && !new URLSearchParams(window.location.search).has('nointro'));
      setTurbo(window.localStorage.getItem('fortress-slot-turbo') === '1');
    } catch {}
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
            setFsDone(true);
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

  const drops = oly ? ((res?.outcome.wins as unknown[] | undefined) ?? []).length : cryDrops;
  type CStep = { grid: number[][]; wins: { cells: [number, number][] }[] };
  // Crystal cascade playback: highlight each winning cluster, drop new gems, repeat.
  useEffect(() => {
    if (oly || !res || spinning) return;
    const steps = (res.outcome.steps as CStep[] | undefined) ?? [];
    if (!steps.length) return;
    const finalGrid = res.outcome.final as number[][];
    const delay = turbo ? 0.4 : 1;
    let i = 0;
    setCryBusy(true);
    const run = () => {
      const st = steps[i];
      setGrid(st.grid);
      setCryHit(new Set(st.wins.flatMap((w) => w.cells.map(([x, y]) => `${x}-${y}`))));
      setCryDrops(i + 1);
      sfx.chime(i % 6);
      timers.current.push(
        window.setTimeout(() => {
          setCryHit(new Set());
          i++;
          setGrid(i < steps.length ? steps[i].grid : finalGrid);
          if (i < steps.length) timers.current.push(window.setTimeout(run, 650 * delay));
          else {
            setCryBusy(false);
            sfx.win(res.multiplier);
            if (res.payout >= res.bet * 10) {
              setCelebrate(res.payout >= res.bet * 25 ? 'mega' : 'big');
              timers.current.push(window.setTimeout(() => setCelebrate(''), 3600));
            }
          }
        }, 800 * delay)
      );
    };
    timers.current.push(window.setTimeout(run, 500 * delay));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [res, spinning]);
  const fsBusy = freeSpins.length > 0 && !fsDone;
  useEffect(() => {
    if (spinning || fsPlaying || fsBusy || cryBusy || celebrate) return;
    const running = autoLeft > 0 || huntLeft > 0;
    if (!running) return;
    if (bet > balance) { setAutoLeft(0); setHuntLeft(0); return; }
    if (huntLeft > 0 && res && freeSpins.length > 0) { setHuntLeft(0); return; }
    const id = window.setTimeout(() => {
      if (huntLeft > 0) setHuntLeft((n) => n - 1);
      else setAutoLeft((n) => n - 1);
      void spin();
    }, turbo ? 350 : 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning, fsPlaying, fsBusy, cryBusy, celebrate, autoLeft, huntLeft, res]);

  async function spin() {
    if (spinning) return;
    setError('');
    setRes(null);
    setCelebrate('');
    setSpinning(true);
    setFsDone(false);
    setCryDrops(0);
    setCryHit(new Set());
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
          }, (450 + c * 220) * speed)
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
            if (oly && !fs.length && r.payout >= r.bet * 10) {
              setCelebrate(r.payout >= r.bet * 25 ? 'mega' : 'big');
              timers.current.push(window.setTimeout(() => setCelebrate(''), 3600));
            }
          } else if (r.payout === 0) sfx.lose();
        }, (450 + cols * 220 + 100) * speed)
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

  const cell = oly ? 'h-10 w-10 sm:h-16 sm:w-16' : 'h-9 w-9 sm:h-14 sm:w-14';
  const quick = [limits.minBet, 50, 100, 250, 500, 1000].filter((v, i, a) => v <= limits.maxBet && a.indexOf(v) === i);

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-4" dir="ltr">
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
        @keyframes tsl-parx{0%{transform:translateX(-6%)}100%{transform:translateX(6%)}}
        @keyframes tsl-turn{to{transform:rotate(360deg)}}
        @keyframes tsl-aura{0%,100%{opacity:.35;transform:scale(.96)}50%{opacity:.75;transform:scale(1.04)}}
        .tsl-shell{isolation:isolate;box-shadow:0 24px 70px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.18)}
        .tsl-shell:before{content:'';position:absolute;inset:0;pointer-events:none;z-index:0;background:radial-gradient(ellipse at 50% 38%,rgba(255,255,255,.11),transparent 48%),linear-gradient(115deg,rgba(255,255,255,.06),transparent 28%,transparent 72%,rgba(255,255,255,.05))}
        .tsl-shell:after{content:'';position:absolute;inset:7px;border:1px solid rgba(255,220,150,.16);border-radius:20px;pointer-events:none;z-index:1}
        .tsl-aura{animation:tsl-aura 5s ease-in-out infinite}
        .tsl-shell [data-cell]{transition:box-shadow .22s ease,filter .22s ease}
        .tsl-shell [data-cell].tsl-win{box-shadow:inset 0 0 0 1px rgba(255,238,170,.8),0 0 18px rgba(255,210,100,.45)}
        @media(prefers-reduced-motion:reduce){.tsl-shell *{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}
        @keyframes tsl-tumble{0%{transform:scale(1)}35%{transform:scale(1.2);filter:brightness(1.7)}70%{transform:scale(.8);opacity:.6}100%{transform:scale(1);opacity:1}}
        @keyframes tsl-sheen{0%,100%{opacity:.35}50%{opacity:.8}}
        .tsl-par-a{animation:tsl-parx 26s ease-in-out infinite alternate}
        .tsl-par-b{animation:tsl-parx 15s ease-in-out infinite alternate-reverse}
        .tsl-turn{animation:tsl-turn .8s linear infinite}
        .tsl-drop{animation:tsl-drop .32s ease-out}
        .tsl-win{animation:tsl-tumble .7s ease-out, tsl-pulse 1s .7s ease-in-out infinite}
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
        className="tsl-shell relative overflow-hidden rounded-3xl border border-gold-400/50 p-2 sm:p-5"
        style={{
          background: oly
            ? 'radial-gradient(ellipse at 50% 26%, rgba(88,143,255,.42), transparent 48%), radial-gradient(ellipse at 12% 80%, rgba(245,178,83,.12), transparent 38%), linear-gradient(180deg, #202f78 0%, #0a1448 48%, #030817 100%)'
            : 'radial-gradient(ellipse at 50% 26%, rgba(188,111,255,.42), transparent 48%), radial-gradient(ellipse at 88% 78%, rgba(70,210,255,.13), transparent 38%), linear-gradient(180deg, #321778 0%, #160844 48%, #07031c 100%)'
        }}
      >
        <SkyScene theme={oly ? 'oly' : 'cry'} />
        {/* animated background layers */}
        {oly ? (
          <>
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
          <button type="button" aria-label={t.rules} onClick={() => setPanel('rules')} className="grid h-7 w-7 place-items-center rounded-full border border-white/25 bg-black/40 font-display text-sm font-black text-gold-200">i</button>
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

        {/* hero: large painted character over the sky, title banner */}
        <div className="relative z-10 -mt-2 flex flex-col items-center">
          <div className={cn('tsl-float pointer-events-none shrink-0 sm:w-80', oly ? 'w-[17rem]' : 'w-44')} style={{ filter: oly ? 'drop-shadow(0 0 24px rgba(255,170,90,.55)) drop-shadow(0 6px 8px rgba(0,0,0,.45))' : 'drop-shadow(0 0 24px rgba(214,150,255,.6)) drop-shadow(0 6px 8px rgba(0,0,0,.45))' }}>
            {oly ? <OlympusGod className="h-auto w-full" /> : <CrystalOracle className="h-auto w-full" />}
          </div>
          <div className="relative -mt-14 rounded-xl border border-gold-300/70 px-6 py-1.5 text-center" style={{ background: oly ? 'linear-gradient(180deg,#1b2f78,#08143f)' : 'linear-gradient(180deg,#3a1a8a,#14073f)', boxShadow: '0 0 22px rgba(255,200,100,.35), inset 0 1px 0 rgba(255,255,255,.25)' }}>
            <p className="font-display text-xl font-black uppercase tracking-wide text-gold-200 drop-shadow-[0_2px_4px_rgba(0,0,0,.9)] sm:text-2xl">
              {oly ? 'Olympus Thunder' : 'Crystal Cascade'}
            </p>
            <p className={cn('text-[10px] font-bold', oly ? 'text-sky-200' : 'text-fuchsia-200')}>
              {oly ? (lang === 'ar' ? 'غضب الآلهة · صواعق حتى ١٠٠×' : 'Wrath of the gods · bolts up to 100x') : lang === 'ar' ? 'تجمعات ٧×٧ · انهيارات متتالية' : '7x7 clusters · cascades'}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-5 flex justify-center">
          <div className="rounded-full border border-gold-400/60 bg-black/60 px-4 py-1 text-[11px] font-black tracking-widest text-gold-200" style={{ boxShadow: '0 0 14px rgba(255,200,100,.35)' }}>
            {t.drops} <span className="ms-1 text-white">{drops}</span>
          </div>
        </div>
        <div className="relative z-10 mt-1"><ReelFrame theme={oly ? 'oly' : 'cry'} label={oly ? 'THUNDER REELS' : 'CRYSTAL REELS'}><div className="flex gap-0.5 sm:gap-1">
          {grid.map((col, c) => (
            <div key={c} className="flex flex-col gap-1">
              {col.map((s, r) => {
                const isSpin = spinning && c > stopped;
                const hit = !spinning && res && (oly ? winSymbols.has(s) || (s === 8 && (res.outcome.scatterPay as number) > 0) : cryHit.has(`${c}-${r}`));
                return (
                  <div
                    key={`${c}-${r}-${isSpin ? 'x' : s}`}
                    data-cell
                    style={cellStyle(oly ? 'oly' : 'cry')}
                    className={cn('grid place-items-center rounded-lg', cell, isSpin ? 'tsl-spin' : 'tsl-drop', hit && 'tsl-win bg-gold-500/15 ring-1 ring-gold-300/60')}
                  >
                    <Symbol node={art[s]} size={oly ? 36 : 32} />
                  </div>
                );
              })}
            </div>
          ))}
        </div></ReelFrame></div>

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
        <div className="relative z-10 mt-2 min-h-[2rem] text-center">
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

        {(showIntro || panel) && (
          <div className="absolute inset-0 z-40 grid place-items-center overflow-hidden rounded-3xl bg-black/80 p-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <div className="w-full max-w-xs rounded-2xl border border-gold-400/60 p-4 text-center" style={{ background: 'linear-gradient(180deg,#14307a,#050a22)', boxShadow: '0 0 30px rgba(255,196,96,.35)' }}>
              {showIntro ? (
                <>
                  <p className="font-display text-xl font-black uppercase text-gold-200">{oly ? 'Olympus Thunder' : 'Crystal Cascade'}</p>
                  <p className="mt-2 text-sm leading-relaxed text-white/85">{oly ? t.howOly : t.howCry}</p>
                  <p className="mt-2 text-xs text-white/55">{t.chipsOnly}</p>
                  <button type="button" onClick={() => setShowIntro(false)} className="mt-4 w-full rounded-full py-2 font-display text-sm font-black text-black" style={{ background: 'linear-gradient(180deg,#fff1b0,#e0a93a)' }}>{t.start}</button>
                </>
              ) : panel === 'rules' ? (
                <>
                  <p className="font-display text-lg font-black text-gold-200">{t.rules}</p>
                  <p className="mt-2 text-sm leading-relaxed text-white/85">{oly ? t.howOly : t.howCry}</p>
                  {!oly && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-white/15 text-xs" dir="ltr">
                      <div className="grid grid-cols-[2.4rem_repeat(6,1fr)] gap-px bg-white/10">
                        <span className="bg-black/50 p-1 text-white/60">{t.size}</span>
                        {[1, 2, 3, 4, 5, 0].map((g) => (
                          <span key={g} className="grid place-items-center bg-black/50 p-0.5"><Symbol node={art[g]} size={20} /></span>
                        ))}
                        {['5', '6', '7', '8', '9+'].map((lab, b) => (
                          <div key={lab} className="contents">
                            <span className="bg-black/50 p-1 font-black text-gold-200">{lab}</span>
                            {[1, 2, 3, 4, 5, 0].map((g) => (
                              <span key={g} className="bg-black/40 p-1 text-center text-white/90">{+(CRY_PAY[[1, 2, 3, 4, 5, 0].indexOf(g) >= 0 ? g : 0][b] * CRY_SCALE).toFixed(2)}</span>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="mt-2 text-[11px] text-white/55">{t.ways} · {t.chipsOnly}</p>
                  <button type="button" onClick={() => setPanel('')} className="mt-3 w-full rounded-full border border-white/25 py-2 text-sm font-bold text-white/80">{t.close}</button>
                </>
              ) : panel === 'hunt' ? (
                <>
                  <p className="font-display text-lg font-black text-gold-200">{t.huntT}</p>
                  <p className="mt-2 text-sm leading-relaxed text-white/85">{t.huntD}</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={() => setPanel('')} className="flex-1 rounded-full border border-white/25 py-2 text-sm font-bold text-white/80">{t.close}</button>
                    <button type="button" disabled={spinning || bet > balance} onClick={() => { setPanel(''); setHuntLeft(50); }} className="flex-1 rounded-full py-2 text-sm font-black text-black disabled:opacity-50" style={{ background: 'linear-gradient(180deg,#fff1b0,#e0a93a)' }}>{t.start}</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-display text-lg font-black text-gold-200">{t.settings}</p>
                  {[
                    [t.sound, sound, () => { setSoundEnabled(!sound); setSound(!sound); }],
                    [t.quick, turbo, () => { const v = !turbo; setTurbo(v); try { window.localStorage.setItem('fortress-slot-turbo', v ? '1' : '0'); } catch {} }],
                    [t.intro, introOn, () => { const v = !introOn; setIntroOn(v); try { window.localStorage.setItem('fortress-slot-intro', v ? 'on' : 'off'); } catch {} }]
                  ].map(([label, on, fn]) => (
                    <button key={label as string} type="button" onClick={fn as () => void} className="mt-2 flex w-full items-center justify-between rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white/90">
                      <span>{label as string}</span>
                      <span className={cn('h-5 w-9 rounded-full p-0.5 transition', on ? 'bg-gold-400' : 'bg-white/20')}><span className={cn('block h-4 w-4 rounded-full bg-white transition', on ? 'translate-x-4' : '')} /></span>
                    </button>
                  ))}
                  <button type="button" onClick={() => setPanel('')} className="mt-4 w-full rounded-full border border-white/25 py-2 text-sm font-bold text-white/80">{t.close}</button>
                </>
              )}
            </div>
          </div>
        )}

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

      <ControlBar
        theme={oly ? 'oly' : 'cry'}
        balance={balance}
        bet={bet}
        win={res ? res.payout : 0}
        spinning={spinning}
        disabled={spinning || fsPlaying || bet > balance}
        spinLabel={spinning ? t.spinning : t.spin}
        balanceLabel={t.balance}
        betLabel={t.bet}
        winLabel={t.win}
        onMinus={() => {
          const i = quick.indexOf(bet);
          setBet(quick[Math.max(0, (i < 0 ? 0 : i) - 1)]);
        }}
        onPlus={() => {
          const i = quick.indexOf(bet);
          setBet(quick[Math.min(quick.length - 1, (i < 0 ? 0 : i) + 1)]);
        }}
        onSpin={() => void spin()}
        extras={(() => {
          const B = (label: string, on: boolean, onClick: () => void, icon: React.ReactNode) => (
          <button type="button" onClick={onClick} aria-pressed={on} className={cn('flex flex-col items-center gap-0.5 rounded-xl border px-1 py-1.5 text-[10px] font-black tracking-wide transition active:scale-95', on ? 'border-gold-300 bg-gold-500/25 text-gold-100' : 'border-white/15 bg-black/35 text-white/75')}>
            {icon}
            <span className="truncate">{label}</span>
          </button>
        );
          const ic = (d: string) => (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
          );
          return (
            <>
              {B(autoLeft > 0 ? `${t.stop} ${autoLeft}` : t.auto, autoLeft > 0, () => { if (autoLeft > 0) setAutoLeft(0); else if (!spinning) setAutoLeft(10); }, ic('M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3'))}
              {B(t.turbo, turbo, () => { const v = !turbo; setTurbo(v); try { window.localStorage.setItem('fortress-slot-turbo', v ? '1' : '0'); } catch {} }, ic('M13 2L4 14h7l-1 8 9-12h-7z'))}
              {oly && B(huntLeft > 0 ? `${t.stop} ${huntLeft}` : t.hunt, huntLeft > 0, () => { if (huntLeft > 0) setHuntLeft(0); else setPanel('hunt'); }, ic('M12 2l3 6 6 .9-4.5 4.3 1.1 6.3L12 16.5 6.4 19.5l1.1-6.3L3 8.9 9 8z'))}
              {B(t.settings, false, () => setPanel('settings'), ic('M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z'))}
            </>
          );
        })()}
        chips={quick.map((q) => (
          <button key={q} type="button" onClick={() => setBet(q)} className={cn('bet-chip', bet === q && 'ring-1 ring-gold-300')}>
            {q}
          </button>
        ))}
      />
      <p className="break-all text-center text-[10px] text-white/30">
        {t.fair}: {seedHash} · {t.pays}
      </p>
    </div>
  );
}
