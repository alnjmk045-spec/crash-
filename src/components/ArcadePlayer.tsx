'use client';

import Link from 'next/link';
import { Ratio } from '@/components/Ratio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { ENGINE_ASPECT, ENGINE_PAD, type EngineName, type Input } from '@/lib/arcade';
import { ArcadeRound, BIT, STEP, seedFromToken, type Replay } from '@/lib/games/replay';

type StartRes = { sessionToken: string; maxScore: number; expiresAt: string };
type SubmitRes = { score: number; maxScore: number; pointsAwarded: number; unlocked: string[] };

export type ArcadeGameInfo = {
  slug: string;
  titleAr: string;
  titleEn: string;
  pointsReward: number;
  engine: EngineName;
  maxScore: number;
  hintAr: string;
  hintEn: string;
};

type Phase = 'idle' | 'starting' | 'playing' | 'over' | 'submitting' | 'done';

const HINT_DEFAULT = 'الأسهم / WASD للحركة · مسافة للقفز أو الضرب · الماوس يعمل كذلك';

export function ArcadePlayer({ game }: { game: ArcadeGameInfo }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<Input>({
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    pointer: { x: 0, y: 0, down: false }
  });
  const rafRef = useRef<number>(0);
  const scoreRef = useRef(0);
  const overRef = useRef(false);
  const phaseRef = useRef<Phase>('idle');
  /** The input log of the round just played. The server replays it to compute the score. */
  const replayRef = useRef<Replay | null>(null);
  const holdRef = useRef<{ timer: ReturnType<typeof setInterval> | null }>({ timer: null });

  const [phase, setPhase] = useState<Phase>('idle');
  const [score, setScore] = useState(0);
  const [session, setSession] = useState<StartRes | null>(null);
  const [result, setResult] = useState<SubmitRes | null>(null);
  const [error, setError] = useState('');

  const setPhaseSafe = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const submit = useCallback(
    async () => {
      if (!session || !replayRef.current) return;
      setPhaseSafe('submitting');
      try {
        const r = await api<SubmitRes>(`/api/games/${game.slug}/submit`, {
          method: 'POST',
          json: { token: session.sessionToken, replay: replayRef.current }
        });
        setResult(r);
        setPhaseSafe('done');
      } catch (e) {
        setError(e instanceof ApiClientError ? e.message : 'تعذّر إرسال النتيجة');
        setPhaseSafe('over');
      }
    },
    [game.slug, session, setPhaseSafe]
  );

  const start = useCallback(async () => {
    setError('');
    setResult(null);
    setPhaseSafe('starting');
    try {
      const r = await api<StartRes>(`/api/games/${game.slug}/start`, { method: 'POST', json: {} });
      setSession(r);
      setScore(0);
      scoreRef.current = 0;
      overRef.current = false;
      setPhaseSafe('playing');
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر بدء اللعبة');
      setPhaseSafe('idle');
    }
  }, [game.slug, setPhaseSafe]);

  // Size the board before the round starts too, so the start card is not
  // crammed into the browser's default 300x150 canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.round(wrap.clientWidth);
    const aspect = ENGINE_ASPECT[game.engine] ?? 0.62;
    const cssH = Math.round(Math.min(cssW * aspect, window.innerHeight * 0.72));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
  }, [game.engine, phase]);

  // ---------------------------------------------------------------- game loop
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.round(wrap.clientWidth);
    const aspect = ENGINE_ASPECT[game.engine] ?? 0.62;
    const cssH = Math.round(Math.min(cssW * aspect, window.innerHeight * 0.72));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx || !session) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Same round class the server replays: fixed step, seed from the session token.
    let round: ArcadeRound;
    try {
      round = new ArcadeRound(
        game.engine,
        { w: cssW, h: cssH, seed: seedFromToken(session.sessionToken), maxScore: game.maxScore },
        ctx
      );
    } catch {
      setError('هذه اللعبة غير متاحة');
      setPhaseSafe('idle');
      return;
    }

    let last = performance.now();
    let acc = 0;
    const finish = () => {
      overRef.current = true;
      replayRef.current = round.replay();
      scoreRef.current = round.score;
      setScore(round.score);
      setPhaseSafe('over');
    };

    const loop = (now: number) => {
      acc += Math.min(0.25, (now - last) / 1000);
      last = now;
      let over = false;
      while (acc >= STEP && !over) {
        acc -= STEP;
        const i = inputRef.current;
        const mask =
          (i.up ? BIT.up : 0) | (i.down ? BIT.down : 0) | (i.left ? BIT.left : 0) |
          (i.right ? BIT.right : 0) | (i.fire ? BIT.fire : 0) | (i.pointer.down ? BIT.pointerDown : 0);
        over = round.step({ mask, px: Math.round(i.pointer.x), py: Math.round(i.pointer.y) });
      }
      if (round.score !== scoreRef.current) {
        scoreRef.current = round.score;
        setScore(round.score);
      }
      if (over) {
        round.draw();
        finish();
        return;
      }
      round.draw();
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, game.engine, game.maxScore, session, setPhaseSafe]);

  // auto-submit when the round ends
  useEffect(() => {
    if (phase === 'over' && session && replayRef.current && !result) void submit();
  }, [phase, session, submit]);

  // ---------------------------------------------------------------- keyboard
  useEffect(() => {
    const keyMap: Record<string, keyof Omit<Input, 'pointer'>> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      KeyW: 'up',
      KeyS: 'down',
      KeyA: 'left',
      KeyD: 'right',
      Space: 'fire',
      Enter: 'fire'
    };
    const set = (e: KeyboardEvent, value: boolean) => {
      const k = keyMap[e.code];
      if (!k) return;
      if (phaseRef.current !== 'playing') return;
      e.preventDefault();
      inputRef.current[k] = value;
    };
    const down = (e: KeyboardEvent) => set(e, true);
    const up = (e: KeyboardEvent) => set(e, false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // ----------------------------------------------------------------- pointer
  const pointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pointerPos(e);
    inputRef.current.pointer = { x: p.x, y: p.y, down: true };
    inputRef.current.fire = true;
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = pointerPos(e);
    inputRef.current.pointer.x = p.x;
    inputRef.current.pointer.y = p.y;
  };
  const onPointerUp = () => {
    inputRef.current.pointer.down = false;
    inputRef.current.fire = false;
  };

  /** A short pulse per press: grid games read the rising edge, holding repeats. */
  const press = useCallback((key: 'up' | 'down' | 'left' | 'right' | 'fire') => {
    if (phaseRef.current !== 'playing') return;
    const set = (v: boolean) => {
      if (key === 'fire') inputRef.current.fire = v;
      else inputRef.current[key] = v;
    };
    set(true);
    window.setTimeout(() => set(false), 110);
    if (holdRef.current.timer) clearInterval(holdRef.current.timer);
    holdRef.current.timer = setInterval(() => {
      set(true);
      window.setTimeout(() => set(false), 110);
    }, 190);
  }, []);

  const release = useCallback(() => {
    if (holdRef.current.timer) {
      clearInterval(holdRef.current.timer);
      holdRef.current.timer = null;
    }
    inputRef.current.up = false;
    inputRef.current.down = false;
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.fire = false;
  }, []);

  const best = Math.max(score, result?.score ?? 0);
  const pct = Math.round((best / Math.max(1, game.maxScore)) * 100);

  return (
    <div className="space-y-4">
      <div ref={wrapRef} className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-ink-950 shadow-[0_0_60px_-20px_rgba(232,182,76,0.5)]">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerUp}
          className="block w-full touch-none select-none"
        />

        {phase === 'playing' && (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3">
            <span className="rounded-full bg-black/50 px-3 py-1 text-[11px] font-bold text-white/70 backdrop-blur">
              {game.titleAr}
            </span>
            <span className="rounded-full bg-gold-500/15 px-3 py-1 text-sm font-black text-gold-200 backdrop-blur">
              <Ratio a={score} b={game.maxScore} />
            </span>
          </div>
        )}

        {(phase === 'idle' || phase === 'starting') && (
          <Overlay>
            <h3 className="font-display text-2xl font-black text-white">{game.titleAr}</h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/60">{game.hintAr}</p>
            <button onClick={() => void start()} disabled={phase === 'starting'} className="btn btn-gold mt-5 px-8 py-3 text-base">
              {phase === 'starting' ? 'جارٍ التحضير…' : 'ابدأ اللعب'}
            </button>
            <p className="mt-3 text-[11px] text-white/35">
              أعلى نتيجة ممكنة {game.maxScore} نقطة · الجولة تُحتسب على الخادم
            </p>
          </Overlay>
        )}

        {phase === 'submitting' && (
          <Overlay>
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold-400/30 border-t-gold-400" />
            <p className="mt-4 text-sm text-white/60">جارٍ احتساب النقاط…</p>
          </Overlay>
        )}

        {phase === 'over' && !result && (
          <Overlay>
            <h3 className="font-display text-2xl font-black text-white">انتهت الجولة</h3>
            <p className="mt-2 text-4xl font-black gold-text">{score}</p>
            <p className="text-xs text-white/45">من {game.maxScore} نقطة</p>
            {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
            <button onClick={() => void start()} className="btn btn-gold mt-5 px-8 py-3">
              العب مرة أخرى
            </button>
          </Overlay>
        )}

        {phase === 'done' && result && (
          <Overlay>
            <span className="chip-gold">النتيجة معتمدة ✓</span>
            <h3 className="mt-3 font-display text-2xl font-black text-white">
              +{result.pointsAwarded} نقطة
            </h3>
            <p className="mt-1 text-sm text-white/60">
              نتيجتك {result.score} من {result.maxScore}
            </p>
            <div className="mt-4 h-2 w-56 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gold-sheen" style={{ width: `${pct}%` }} />
            </div>
            {result.unlocked.length > 0 && (
              <p className="mt-3 text-xs text-gold-300">فتحت إنجازًا جديدًا 🏆</p>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button onClick={() => void start()} className="btn btn-gold px-6 py-2.5">
                جولة أخرى
              </button>
              <Link href="/vip" className="btn btn-ghost px-6 py-2.5">
                مستويات VIP
              </Link>
              <Link href="/games" className="btn btn-ghost px-6 py-2.5">
                كل الألعاب
              </Link>
            </div>
          </Overlay>
        )}
      </div>

      {ENGINE_PAD[game.engine] === 'dpad' && (
        <div className="mx-auto grid w-full max-w-[240px] grid-cols-3 gap-2 select-none">
          {(
            [
              ['', 'up', ''],
              ['left', 'down', 'right']
            ] as const
          ).map((row, ri) =>
            row.map((dir, ci) =>
              dir ? (
                <button
                  key={`${ri}-${ci}`}
                  type="button"
                  aria-label={dir}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    press(dir);
                  }}
                  onPointerUp={release}
                  onPointerCancel={release}
                  onPointerLeave={release}
                  className="grid h-12 place-items-center rounded-xl border border-gold-500/25 bg-ink-900/80 text-lg text-gold-200 active:bg-gold-500/20"
                >
                  {dir === 'up' ? '▲' : dir === 'down' ? '▼' : dir === 'left' ? '◀' : '▶'}
                </button>
              ) : (
                <span key={`${ri}-${ci}`} />
              )
            )
          )}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              press('fire');
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={release}
            className="col-span-3 rounded-xl border border-gold-500/40 bg-gold-500/15 py-2 text-xs font-bold text-gold-100 active:bg-gold-500/30"
          >
            تدوير / إسقاط
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/40">
        <span>{game.hintAr || HINT_DEFAULT}</span>
        <span>
          المكافأة الأساسية +{game.pointsReward} ★ · الحد اليومي 150 ★
        </span>
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-ink-950/80 px-6 text-center backdrop-blur-sm">
      <div className="flex flex-col items-center">{children}</div>
    </div>
  );
}
