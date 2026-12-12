'use client';

import Link from 'next/link';
import { Ratio } from '@/components/Ratio';
import { useEffect, useRef, useState } from 'react';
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

  /** The browser never sends a score: only answers, a flip log or server-signed presses. */
  async function submit(extra: Record<string, unknown>) {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<SubmitRes>(`/api/games/${game.slug}/submit`, {
        method: 'POST',
        json: { token: session.sessionToken, ...extra }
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
        <p className="mt-3 text-[10px] text-white/30">النتائج بتتحقق على الخادم، والنقاط بتتحول للمحفظة بعد التحقق.</p>
      </div>
    );
  }

  if (game.type === 'MEMORY') {
    return (
      <MemoryGame
        config={session.game.config}
        slug={game.slug}
        token={session.sessionToken}
        onDone={(flips) => submit({ flips })}
        busy={busy}
        error={error}
      />
    );
  }
  if (game.type === 'REACTION') {
    return (
      <ReactionGame
        config={session.game.config}
        slug={game.slug}
        token={session.sessionToken}
        onDone={(reactions) => submit({ reactions })}
        busy={busy}
        error={error}
      />
    );
  }
  return <QuizGame config={session.game.config} onDone={(_s, answers) => submit({ answers })} busy={busy} error={error} />;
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
          سؤال <Ratio a={idx + 1} b={questions.length} />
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
  slug,
  token,
  onDone,
  busy,
  error
}: {
  config: Config;
  slug: string;
  token: string;
  onDone: (flips: number[]) => void;
  busy: boolean;
  error: string;
}) {
  const pairs = Math.min(8, Math.max(4, config.pairs || 6));
  const total = pairs * 2;
  // The server derives the deck and sends it once. Flips are then instant here;
  // the server replays the flip log against the same deck to score the round.
  const [deck, setDeck] = useState<number[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const lock = useRef(false);
  const log = useRef<number[]>([]);

  useEffect(() => {
    let live = true;
    api<{ deck: number[] }>(`/api/games/${slug}/deck`, { method: 'POST', json: { token } })
      .then((r) => live && setDeck(r.deck))
      .catch((e) => live && setLoadError(e instanceof ApiClientError ? e.message : 'تعذّر تحضير اللعبة'));
    return () => {
      live = false;
    };
  }, [slug, token]);

  function flip(i: number) {
    if (!deck || lock.current || flipped.includes(i) || matched.includes(i)) return;
    log.current.push(i);
    const next = [...flipped, i];
    setFlipped(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = next;
    if (deck[a] === deck[b]) {
      const m = [...matched, a, b];
      setMatched(m);
      setFlipped([]);
      if (m.length === total) setTimeout(() => onDone(log.current), 500);
    } else {
      lock.current = true;
      setTimeout(() => {
        setFlipped([]);
        lock.current = false;
      }, 750);
    }
  }

  if (loadError) return <div className="panel mx-auto max-w-xl p-5 text-xs text-red-300">{loadError}</div>;
  if (!deck) return <div className="panel mx-auto max-w-xl p-5 text-center text-xs text-white/40">جارٍ تحضير البطاقات…</div>;

  return (
    <div className="panel mx-auto max-w-xl p-5">
      <div className="mb-3 flex items-center justify-between text-xs text-white/50">
        <span>أزواج: <Ratio a={matched.length / 2} b={pairs} /></span>
        <span>محاولات: {moves}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {deck.map((pair, i) => {
          const open = flipped.includes(i) || matched.includes(i);
          return (
            <button
              key={i}
              onClick={() => flip(i)}
              className={cn(
                'grid aspect-square place-items-center rounded-xl border text-2xl transition',
                open
                  ? 'border-gold-500/50 bg-gold-500/15'
                  : 'border-white/10 bg-ink-900/70 hover:border-gold-500/30'
              )}
            >
              {open ? SYMBOLS[pair] : '❔'}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
      {busy && <p className="mt-3 text-center text-xs text-white/40">جارٍ التحقق…</p>}
    </div>
  );
}

type SignedPress = { round: number; goAt: number; ms: number; sig: string };

function ReactionGame({
  config,
  slug,
  token,
  onDone,
  busy,
  error
}: {
  config: Config;
  slug: string;
  token: string;
  onDone: (results: SignedPress[]) => void;
  busy: boolean;
  error: string;
}) {
  const rounds = Math.min(10, Math.max(3, config.rounds || 5));
  const [round, setRound] = useState(0);
  const [state, setState] = useState<'idle' | 'arming' | 'wait' | 'go' | 'sending' | 'done'>('idle');
  const [results, setResults] = useState<SignedPress[]>([]);
  const [netError, setNetError] = useState('');
  const ticket = useRef<{ round: number; goAt: number; sig: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The server picks the delay and times the press. The browser only waits and taps.
  async function begin() {
    setNetError('');
    setState('arming');
    try {
      const t = await api<{ round: number; delayMs: number; goAt: number; sig: string }>(`/api/games/${slug}/arm`, {
        method: 'POST',
        json: { token, round }
      });
      ticket.current = { round: t.round, goAt: t.goAt, sig: t.sig };
      setState('wait');
      timer.current = setTimeout(() => setState('go'), t.delayMs);
    } catch (e) {
      setNetError(e instanceof ApiClientError ? e.message : 'تعذّر بدء الجولة');
      setState('idle');
    }
  }

  async function hit() {
    if (state === 'wait') {
      if (timer.current) clearTimeout(timer.current);
      setState('idle');
      return;
    }
    if (state !== 'go' || !ticket.current) return;
    setState('sending');
    try {
      const r = await api<SignedPress>(`/api/games/${slug}/press`, {
        method: 'POST',
        json: { token, ...ticket.current }
      });
      const next = [...results, r];
      setResults(next);
      if (round + 1 >= rounds) {
        setState('done');
        onDone(next);
      } else {
        setRound(round + 1);
        setState('idle');
      }
    } catch (e) {
      setNetError(e instanceof ApiClientError ? e.message : 'تعذّر تسجيل الضغطة');
      setState('idle');
    }
  }

  const avg = results.length ? Math.round(results.reduce((a, b) => a + b.ms, 0) / results.length) : 0;

  return (
    <div className="panel mx-auto max-w-md p-6 text-center">
      <p className="text-xs text-white/50">الجولة <Ratio a={Math.min(round + 1, rounds)} b={rounds} /></p>
      <button
        onClick={state === 'idle' ? () => void begin() : () => void hit()}
        className={cn(
          'mt-4 grid h-48 w-full place-items-center rounded-2xl border text-lg font-bold transition',
          state === 'go'
            ? 'border-gold-400 bg-gold-sheen text-ink-950'
            : state === 'wait'
              ? 'border-red-500/40 bg-red-500/15 text-red-200'
              : 'border-white/10 bg-ink-900/70 text-white/70'
        )}
      >
        {state === 'idle' ? 'اضغط للبدء' : state === 'arming' || state === 'sending' ? '…' : state === 'wait' ? 'انتظر اللون الذهبي…' : 'اضغط الآن!'}
      </button>
      {results.length > 0 && <p className="mt-3 text-xs text-white/50">متوسط الاستجابة: {avg}ms</p>}
      {(error || netError) && <p className="mt-3 text-xs text-red-300">{error || netError}</p>}
      {busy && <p className="mt-3 text-xs text-white/40">جارٍ التحقق…</p>}
    </div>
  );
}
