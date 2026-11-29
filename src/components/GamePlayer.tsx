'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';

type Question = { q: string; options: string[] };
type Config = { questions?: Question[]; pairs?: number; rounds?: number; timeLimitSec?: number };

export type PlayableGame = {
  slug: string;
  titleAr: string;
  titleEn: string;
  type: string;
  pointsReward: number;
  config: Config;
};

type StartRes = { sessionToken: string; maxScore: number; expiresAt: string; game: PlayableGame };
type SubmitRes = { score: number; maxScore: number; pointsAwarded: number; unlocked: string[] };

export function GamePlayer({ game }: { game: PlayableGame }) {
  const [session, setSession] = useState<StartRes | null>(null);
  const [result, setResult] = useState<SubmitRes | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const startedAt = useRef<number>(0);

  async function start() {
    setError('');
    setResult(null);
    setBusy(true);
    try {
      const r = await api<StartRes>(`/api/games/${game.slug}/start`, { method: 'POST', json: {} });
      startedAt.current = Date.now();
      setSession(r);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر بدء اللعبة');
    } finally {
      setBusy(false);
    }
  }

  async function submit(score: number, answers?: number[]) {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<SubmitRes>(`/api/games/${game.slug}/submit`, {
        method: 'POST',
        json: { token: session.sessionToken, score, answers }
      });
      setResult(r);
      setSession(null);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر إرسال النتيجة');
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div className="panel-gold mx-auto max-w-md p-6 text-center">
        <p className="text-4xl">🏆</p>
        <h2 className="mt-3 font-display text-2xl font-bold text-white">انتهت اللعبة</h2>
        <p className="mt-1 text-sm text-white/60">
          نتيجتك: <span className="font-bold text-gold-300">{result.score}</span> / {result.maxScore}
        </p>
        <p className="mt-3 rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2 text-sm font-semibold text-gold-200">
          +{result.pointsAwarded} نقطة
        </p>
        {result.unlocked.length > 0 && (
          <p className="mt-2 text-xs text-gold-300">إنجازات: {result.unlocked.join('، ')}</p>
        )}
        <div className="mt-5 flex gap-2">
          <button onClick={start} className="btn-gold flex-1">
            العب مجددًا
          </button>
          <Link href="/games" className="btn-ghost flex-1">
            كل الألعاب
          </Link>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="panel mx-auto max-w-md p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold-500/12 text-3xl">
          🎮
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-white">
          {game.titleAr}
        </h2>
        <p className="mt-1 text-xs text-white/50">
          {game.type === 'DAILY_CHALLENGE' ? 'تحدي اليوم — محاولة واحدة كل 24 ساعة.' : `المكافأة: ${game.pointsReward} نقطة`}
        </p>
        {error && <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
        <button onClick={start} disabled={busy} className="btn-gold mt-5 w-full">
          {busy ? 'جارٍ البدء…' : 'ابدأ اللعبة'}
        </button>
        <p className="mt-3 text-[10px] text-white/30">يجب تسجيل الدخول. النتائج تُحقق على الخادم.</p>
      </div>
    );
  }

  if (game.type === 'MEMORY') {
    return <MemoryGame config={session.game.config} onDone={submit} busy={busy} error={error} />;
  }
  if (game.type === 'REACTION') {
    return <ReactionGame config={session.game.config} onDone={submit} busy={busy} error={error} />;
  }
  return <QuizGame config={session.game.config} onDone={submit} busy={busy} error={error} />;
}

function QuizGame({
  config,
  onDone,
  busy,
  error
}: {
  config: Config;
  onDone: (score: number, answers: number[]) => void;
  busy: boolean;
  error: string;
}) {
  const questions = config.questions || [];
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  if (questions.length === 0) {
    return <p className="panel p-6 text-center text-sm text-white/50">لا توجد أسئلة مُعدّة لهذه اللعبة.</p>;
  }

  const q = questions[idx];
  const chosen = answers[idx];

  function choose(i: number) {
    const next = [...answers];
    next[idx] = i;
    setAnswers(next);
  }

  function next() {
    if (idx + 1 < questions.length) setIdx(idx + 1);
    else onDone(0, answers);
  }

  return (
    <div className="panel mx-auto max-w-xl p-6">
      <div className="mb-4 flex items-center justify-between text-xs text-white/50">
        <span>
          سؤال {idx + 1} / {questions.length}
        </span>
        <span className="chip-gold text-[10px]">{config.timeLimitSec ? `${config.timeLimitSec}s` : 'ذكاء'}</span>
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-gold-sheen transition-all" style={{ width: `${((idx + 1) / questions.length) * 100}%` }} />
      </div>
      <h3 className="text-lg font-semibold leading-relaxed text-white">{q.q}</h3>
      <div className="mt-4 space-y-2">
        {q.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => choose(i)}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-start text-sm transition',
              chosen === i
                ? 'border-gold-500/60 bg-gold-500/15 text-gold-100'
                : 'border-white/10 bg-ink-900/60 text-white/75 hover:border-gold-500/30'
            )}
          >
            <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold', chosen === i ? 'bg-gold-sheen text-ink-950' : 'bg-white/[0.06] text-white/50')}>
              {String.fromCharCode(65 + i)}
            </span>
            {opt}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
      <button onClick={next} disabled={chosen === undefined || busy} className="btn-gold mt-5 w-full">
        {busy ? 'جارٍ الإرسال…' : idx + 1 === questions.length ? 'إنهاء وإرسال' : 'التالي'}
      </button>
    </div>
  );
}

const SYMBOLS = ['🛡️', '👑', '💎', '🔥', '⭐', '🎯', '🏆', '⚡'];

function MemoryGame({
  config,
  onDone,
  busy,
  error
}: {
  config: Config;
  onDone: (score: number) => void;
  busy: boolean;
  error: string;
}) {
  const pairs = Math.min(8, Math.max(4, config.pairs || 6));
  const deck = useMemo(() => {
    const base = SYMBOLS.slice(0, pairs).flatMap((s) => [s, s]);
    return base
      .map((s, i) => ({ id: i, s }))
      .sort(() => Math.random() - 0.5);
  }, [pairs]);

  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const lock = useRef(false);

  function flip(i: number) {
    if (lock.current || flipped.includes(i) || matched.includes(i)) return;
    const next = [...flipped, i];
    setFlipped(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = next;
      if (deck[a].s === deck[b].s) {
        const m = [...matched, a, b];
        setMatched(m);
        setFlipped([]);
        if (m.length === deck.length) {
          setTimeout(() => onDone((deck.length / 2) * 10), 500);
        }
      } else {
        lock.current = true;
        setTimeout(() => {
          setFlipped([]);
          lock.current = false;
        }, 750);
      }
    }
  }

  return (
    <div className="panel mx-auto max-w-xl p-5">
      <div className="mb-3 flex items-center justify-between text-xs text-white/50">
        <span>أزواج: {matched.length / 2} / {pairs}</span>
        <span>محاولات: {moves}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {deck.map((card, i) => {
          const open = flipped.includes(i) || matched.includes(i);
          return (
            <button
              key={card.id}
              onClick={() => flip(i)}
              className={cn(
                'grid aspect-square place-items-center rounded-xl border text-2xl transition',
                open
                  ? 'border-gold-500/50 bg-gold-500/15'
                  : 'border-white/10 bg-ink-900/70 hover:border-gold-500/30'
              )}
            >
              {open ? card.s : '❔'}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
      {busy && <p className="mt-3 text-center text-xs text-white/40">جارٍ التحقق…</p>}
    </div>
  );
}

function ReactionGame({
  config,
  onDone,
  busy,
  error
}: {
  config: Config;
  onDone: (score: number) => void;
  busy: boolean;
  error: string;
}) {
  const rounds = Math.min(10, Math.max(3, config.rounds || 5));
  const [round, setRound] = useState(0);
  const [state, setState] = useState<'idle' | 'wait' | 'go' | 'done'>('idle');
  const [times, setTimes] = useState<number[]>([]);
  const goAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function begin() {
    setState('wait');
    timer.current = setTimeout(() => {
      goAt.current = Date.now();
      setState('go');
    }, 900 + Math.random() * 2200);
  }

  function hit() {
    if (state === 'wait') {
      if (timer.current) clearTimeout(timer.current);
      setState('idle');
      return;
    }
    if (state !== 'go') return;
    const ms = Date.now() - goAt.current;
    const next = [...times, ms];
    setTimes(next);
    if (round + 1 >= rounds) {
      const avg = next.reduce((a, b) => a + b, 0) / next.length;
      const score = Math.max(0, Math.min(100, Math.round(100 - (avg - 200) / 12)));
      setState('done');
      onDone(score);
    } else {
      setRound(round + 1);
      setState('idle');
    }
  }

  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;

  return (
    <div className="panel mx-auto max-w-md p-6 text-center">
      <p className="text-xs text-white/50">الجولة {Math.min(round + 1, rounds)} / {rounds}</p>
      <button
        onClick={state === 'idle' ? begin : hit}
        className={cn(
          'mt-4 grid h-48 w-full place-items-center rounded-2xl border text-lg font-bold transition',
          state === 'go'
            ? 'border-gold-400 bg-gold-sheen text-ink-950'
            : state === 'wait'
              ? 'border-red-500/40 bg-red-500/15 text-red-200'
              : 'border-white/10 bg-ink-900/70 text-white/70'
        )}
      >
        {state === 'idle' ? 'اضغط للبدء' : state === 'wait' ? 'انتظر اللون الذهبي…' : 'اضغط الآن!'}
      </button>
      {times.length > 0 && <p className="mt-3 text-xs text-white/50">متوسط الاستجابة: {avg}ms</p>}
      {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
      {busy && <p className="mt-3 text-xs text-white/40">جارٍ التحقق…</p>}
    </div>
  );
}
