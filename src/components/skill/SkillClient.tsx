'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { cn } from '@/lib/utils';
import type { Lang } from '@/lib/i18n';

type StartResponse = {
  token: string;
  game: string;
  expiresAt: string;
  state: Record<string, any>;
  limits: { sessionTtlMs: number; maxPointsPerRun: number; dailyRunsPerGame: number };
};

type SubmitResponse = {
  game: string;
  score: number;
  maxScore: number;
  correct: number;
  total: number;
  pointsAwarded: number;
};

type Props = {
  slug: string;
  titleAr: string;
  titleEn: string;
  rulesAr: string[];
  rulesEn: string[];
  tutorialAr: string[];
  tutorialEn: string[];
  lang: Lang;
  signedIn: boolean;
};

const T = {
  ar: {
    start: 'ابدأ الجلسة',
    restart: 'جولة جديدة',
    submit: 'أرسل النتيجة',
    submitting: 'جارٍ التحقق…',
    rules: 'القواعد',
    tutorial: 'كيف تلعب',
    signIn: 'سجّل الدخول للعب',
    points: 'نقطة',
    score: 'النتيجة',
    correct: 'إجابات صحيحة',
    time: 'الوقت',
    daily: 'جولات اليوم',
    limit: 'وصلت للحد اليومي لهذه اللعبة. عُد غدًا.',
    memoryReveal: 'احفظ ترتيب البطاقات…',
    memoryTurn: 'أعد ترتيب البطاقات بنفس التسلسل',
    memoryDone: 'تم',
    reactionWait: 'انتظر اللون الأخضر ثم اضغط',
    reactionGo: 'اضغط الآن!',
    reactionMs: 'زمن رد فعلك',
    move: 'اكتب الحركة',
    moveHint: 'تلميح',
    solved: 'تم الحل',
    sudokuHint: 'املأ كل الخلايا الفارغة بالأرقام 1–9 دون تكرار في صف أو عمود أو مربع.',
    pickOne: 'اختر إجابة',
    noSession: 'انتهت الجلسة — ابدأ من جديد.',
    pointsEarned: 'نقاط مكتسبة'
  },
  en: {
    start: 'Start session',
    restart: 'New round',
    submit: 'Submit result',
    submitting: 'Verifying…',
    rules: 'Rules',
    tutorial: 'How to play',
    signIn: 'Sign in to play',
    points: 'pts',
    score: 'Score',
    correct: 'Correct',
    time: 'Time',
    daily: 'Rounds today',
    limit: 'Daily limit reached for this game. Come back tomorrow.',
    memoryReveal: 'Memorise the card order…',
    memoryTurn: 'Reproduce the exact order',
    memoryDone: 'Done',
    reactionWait: 'Wait for green, then click',
    reactionGo: 'Click now!',
    reactionMs: 'Reaction time',
    move: 'Type your move',
    moveHint: 'Hint',
    solved: 'Solved',
    sudokuHint: 'Fill every empty cell with 1–9, no repeats per row, column or box.',
    pickOne: 'Pick an answer',
    noSession: 'Session expired — start again.',
    pointsEarned: 'Points earned'
  }
} as const;

export function SkillClient(props: Props) {
  const { slug, lang, signedIn } = props;
  const t = T[lang];
  const [session, setSession] = useState<StartResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [tab, setTab] = useState<'play' | 'rules' | 'tutorial'>('play');

  // per-game local state
  const [answers, setAnswers] = useState<number[]>([]);
  const [grid, setGrid] = useState<number[][]>([]);
  const [board, setBoard] = useState<number[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const [move, setMove] = useState('');
  const [reveal, setReveal] = useState(true);
  const [reaction, setReaction] = useState<'idle' | 'wait' | 'go' | 'done'>('idle');
  const [reactionMs, setReactionMs] = useState(0);
  const goAt = useRef(0);
  const startedAt = useRef(0);

  const resetLocal = useCallback(
    (s: StartResponse) => {
      setAnswers([]);
      setMove('');
      setResult(null);
      setError(null);
      setReaction('idle');
      setReactionMs(0);
      startedAt.current = Date.now();
      if (slug === 'sudoku') setGrid((s.state.puzzle as number[][]).map((r) => [...r]));
      if (slug === 'puzzle') setBoard([...(s.state.board as number[])]);
      if (slug === 'memory') {
        setOrder([]);
        setReveal(true);
      }
      if (slug === 'reaction') {
        goAt.current = Number(s.state.goAt);
      }
    },
    [slug]
  );

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<StartResponse>('/api/skill/start', { method: 'POST', json: { game: slug } });
      setSession(r);
      resetLocal(r);
      setTab('play');
    } catch (e: any) {
      setError(e?.message || t.noSession);
    } finally {
      setBusy(false);
    }
  }

  async function submit(payload: Record<string, unknown>) {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<SubmitResponse>('/api/skill/submit', {
        method: 'POST',
        json: { token: session.token, payload }
      });
      setResult(r);
    } catch (e: any) {
      setError(e?.message || t.noSession);
    } finally {
      setBusy(false);
    }
  }

  /* ------------------------------ memory ------------------------------ */
  useEffect(() => {
    if (slug !== 'memory' || !session || !reveal) return;
    const id = setTimeout(() => setReveal(false), 5000);
    return () => clearTimeout(id);
  }, [slug, session, reveal]);

  /* ----------------------------- reaction ----------------------------- */
  useEffect(() => {
    if (slug !== 'reaction' || !session || reaction !== 'wait') return;
    const delay = Math.max(0, goAt.current - Date.now());
    const id = setTimeout(() => {
      setReaction('go');
      startedAt.current = Date.now();
    }, delay);
    return () => clearTimeout(id);
  }, [slug, session, reaction]);

  const deck = (session?.state.deck as string[] | undefined) ?? [];
  const icons = useMemo(() => Array.from(new Set(deck)), [deck]);

  function clickMemory(icon: string) {
    if (reveal) return;
    const next = [...order, icon];
    setOrder(next);
    if (next.length === deck.length) {
      submit({ order: next });
    }
  }

  function clickReaction() {
    if (reaction === 'go') {
      const ms = Date.now() - startedAt.current;
      setReactionMs(ms);
      setReaction('done');
      submit({ ms });
    } else if (reaction === 'wait') {
      setError(lang === 'ar' ? 'ضغطت مبكرًا — أعد المحاولة' : 'Too early — try again');
      setReaction('idle');
    } else if (reaction === 'idle') {
      setReaction('wait');
    }
  }

  function moveTile(i: number) {
    const blank = board.indexOf(0);
    const [r, c] = [Math.floor(i / 3), i % 3];
    const [br, bc] = [Math.floor(blank / 3), blank % 3];
    if (Math.abs(r - br) + Math.abs(c - bc) !== 1) return;
    const next = [...board];
    [next[i], next[blank]] = [next[blank], next[i]];
    setBoard(next);
  }

  const canSubmit =
    (slug === 'trivia' && answers.length === ((session?.state.questions as any[])?.length ?? 0)) ||
    (slug === 'sudoku' && grid.length === 9) ||
    (slug === 'puzzle' && board.join() === '1,2,3,4,5,6,7,8,0') ||
    (['chess', 'checkers', 'dominoes'].includes(slug) && move.trim().length > 0);

  const submitCurrent = () => {
    if (slug === 'trivia') submit({ answers });
    else if (slug === 'sudoku') submit({ grid });
    else if (slug === 'puzzle') submit({ board });
    else if (['chess', 'checkers', 'dominoes'].includes(slug)) submit({ move });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(['play', 'rules', 'tutorial'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-xs font-bold transition',
              tab === k
                ? 'border-gold-500/60 bg-gold-500/15 text-gold-200'
                : 'border-white/10 bg-white/[0.03] text-white/55 hover:text-white'
            )}
          >
            {k === 'play' ? (lang === 'ar' ? 'اللعب' : 'Play') : k === 'rules' ? t.rules : t.tutorial}
          </button>
        ))}
      </div>

      {tab === 'rules' && (
        <ul className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-sm leading-relaxed text-white/70">
          {(lang === 'ar' ? props.rulesAr : props.rulesEn).map((r, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-gold-400">•</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}

      {tab === 'tutorial' && (
        <ol className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-sm leading-relaxed text-white/70">
          {(lang === 'ar' ? props.tutorialAr : props.tutorialEn).map((r, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold-500/15 text-[11px] font-black text-gold-300">
                {i + 1}
              </span>
              <span>{r}</span>
            </li>
          ))}
        </ol>
      )}

      {tab === 'play' && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
          {!signedIn ? (
            <div className="py-8 text-center">
              <p className="text-sm text-white/55">
                {lang === 'ar' ? 'تحتاج حسابًا لحفظ نتائجك ونقاطك.' : 'You need an account to save scores and points.'}
              </p>
              <Link href="/login" className="btn-luxe mt-4 inline-flex h-10">
                {t.signIn}
              </Link>
            </div>
          ) : result ? (
            <ResultCard result={result} lang={lang} onRestart={start} busy={busy} />
          ) : !session ? (
            <div className="py-8 text-center">
              <button onClick={start} disabled={busy} className="btn-luxe h-11 px-6">
                {busy ? '…' : t.start}
              </button>
              {error && <p className="mt-3 text-xs text-ruby-300">{error}</p>}
            </div>
          ) : (
            <div className="space-y-5">
              {/* trivia */}
              {slug === 'trivia' && (
                <div className="space-y-4">
                  {(session.state.questions as any[]).map((q, qi) => (
                    <div key={qi} className="rounded-xl border border-white/10 bg-black/20 p-4">
                      <p className="mb-3 text-sm font-bold text-white">{lang === 'ar' ? q.q : q.qEn}</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((o: string, oi: number) => (
                          <button
                            key={oi}
                            onClick={() =>
                              setAnswers((a) => {
                                const n = [...a];
                                n[qi] = oi;
                                return n;
                              })
                            }
                            className={cn(
                              'rounded-lg border px-3 py-2 text-start text-xs transition',
                              answers[qi] === oi
                                ? 'border-gold-500/60 bg-gold-500/15 text-gold-200'
                                : 'border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25'
                            )}
                          >
                            {o}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* sudoku */}
              {slug === 'sudoku' && (
                <div>
                  <p className="mb-3 text-xs text-white/45">{t.sudokuHint}</p>
                  <div className="mx-auto grid max-w-md grid-cols-9 overflow-hidden rounded-lg border border-gold-500/30">
                    {grid.map((row, r) =>
                      row.map((v, c) => {
                        const fixed = (session.state.puzzle as number[][])[r][c] !== 0;
                        return (
                          <input
                            key={`${r}-${c}`}
                            value={v || ''}
                            readOnly={fixed}
                            inputMode="numeric"
                            maxLength={1}
                            onChange={(e) => {
                              const val = Number(e.target.value.replace(/\D/g, '')) || 0;
                              setGrid((g) => g.map((rr, ri) => rr.map((cc, ci) => (ri === r && ci === c ? val : cc))));
                            }}
                            className={cn(
                              'h-10 w-full border border-white/10 text-center text-sm outline-none focus:bg-gold-500/10',
                              fixed ? 'bg-white/[0.06] font-bold text-gold-200' : 'bg-black/20 text-white',
                              c % 3 === 2 && c !== 8 && 'border-e-gold-500/30',
                              r % 3 === 2 && r !== 8 && 'border-b-gold-500/30'
                            )}
                          />
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* puzzle */}
              {slug === 'puzzle' && (
                <div className="mx-auto grid max-w-xs grid-cols-3 gap-2">
                  {board.map((v, i) => (
                    <button
                      key={i}
                      onClick={() => moveTile(i)}
                      className={cn(
                        'grid h-20 place-items-center rounded-xl border text-xl font-black transition',
                        v === 0
                          ? 'border-white/5 bg-black/30'
                          : 'border-gold-500/30 bg-gradient-to-br from-gold-500/15 to-black/30 text-gold-200 hover:border-gold-400'
                      )}
                    >
                      {v || ''}
                    </button>
                  ))}
                </div>
              )}

              {/* memory */}
              {slug === 'memory' && (
                <div className="space-y-4 text-center">
                  <p className="text-xs text-white/55">{reveal ? t.memoryReveal : t.memoryTurn}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {(reveal ? deck : deck.map((_, i) => `hidden-${i}`)).map((card, i) => (
                      <div
                        key={i}
                        className={cn(
                          'grid h-16 place-items-center rounded-xl border text-2xl',
                          reveal ? 'border-gold-500/30 bg-gold-500/10' : 'border-white/10 bg-black/30 text-white/10'
                        )}
                      >
                        {reveal ? card : '?'}
                      </div>
                    ))}
                  </div>
                  {!reveal && (
                    <>
                      <div className="flex flex-wrap justify-center gap-2">
                        {icons.map((icon) => (
                          <button
                            key={icon}
                            onClick={() => clickMemory(icon)}
                            className="grid h-14 w-14 place-items-center rounded-xl border border-white/15 bg-white/[0.04] text-2xl transition hover:border-gold-500/50"
                          >
                            {icon}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-white/40">
                        {order.length} / {deck.length}
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* reaction */}
              {slug === 'reaction' && (
                <div className="space-y-4 text-center">
                  <button
                    onClick={clickReaction}
                    disabled={reaction === 'done'}
                    className={cn(
                      'mx-auto grid h-56 w-full max-w-md place-items-center rounded-2xl border text-lg font-black transition',
                      reaction === 'go'
                        ? 'border-jade-400 bg-jade-500/25 text-jade-200'
                        : reaction === 'wait'
                          ? 'border-ruby-500/40 bg-ruby-500/15 text-ruby-200'
                          : reaction === 'done'
                            ? 'border-gold-500/40 bg-gold-500/10 text-gold-200'
                            : 'border-white/10 bg-black/30 text-white/60'
                    )}
                  >
                    {reaction === 'go'
                      ? t.reactionGo
                      : reaction === 'done'
                        ? `${reactionMs} ms`
                        : reaction === 'wait'
                          ? '…'
                          : t.reactionWait}
                  </button>
                  {reaction === 'idle' && (
                    <button onClick={() => setReaction('wait')} className="btn-luxe h-10 px-5">
                      {lang === 'ar' ? 'ابدأ الاختبار' : 'Start test'}
                    </button>
                  )}
                </div>
              )}

              {/* chess / checkers / dominoes */}
              {['chess', 'checkers', 'dominoes'].includes(slug) && (
                <div className="space-y-4">
                  {slug === 'chess' && (
                    <p className="rounded-xl border border-white/10 bg-black/25 p-3 font-mono text-xs text-white/60" dir="ltr">
                      FEN: {String(session.state.fen)}
                    </p>
                  )}
                  {slug === 'checkers' && (
                    <div className="grid grid-cols-8 overflow-hidden rounded-lg border border-white/15">
                      {String(session.state.board)
                        .split('')
                        .map((ch, i) => (
                          <div
                            key={i}
                            className={cn(
                              'grid aspect-square place-items-center text-lg',
                              (Math.floor(i / 8) + (i % 8)) % 2 === 0 ? 'bg-[#2a2114]' : 'bg-[#120f0a]'
                            )}
                          >
                            {ch === 'b' ? '⚫' : ch === 'w' ? '⚪' : ch === 'B' ? '♛' : ch === 'W' ? '♕' : ''}
                          </div>
                        ))}
                    </div>
                  )}
                  {slug === 'dominoes' && (
                    <div className="space-y-2">
                      <p className="text-xs text-white/50">
                        {lang === 'ar' ? 'الأطراف المفتوحة' : 'Open ends'}: {(session.state.ends as number[]).join(' · ')}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(session.state.hand as string[]).map((d) => (
                          <span key={d} className="rounded-lg border border-gold-500/30 bg-gold-500/10 px-3 py-2 font-mono text-sm text-gold-200">
                            {d}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="text-xs text-gold-300">
                    {t.moveHint}: {lang === 'ar' ? String(session.state.hintAr ?? '') : String(session.state.hintEn ?? '')}
                  </p>
                  <input value={move} onChange={(e) => setMove(e.target.value)} placeholder={t.move} className="input" dir="ltr" />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                <p className="text-[11px] text-white/35">
                  {t.daily}: {session.limits.dailyRunsPerGame}
                </p>
                <button onClick={submitCurrent} disabled={busy || !canSubmit} className="btn-luxe h-10 px-5 disabled:opacity-40">
                  {busy ? t.submitting : t.submit}
                </button>
              </div>
              {error && <p className="text-xs text-ruby-300">{error}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ResultCard({ result, lang, onRestart, busy }: { result: SubmitResponse; lang: Lang; onRestart: () => void; busy: boolean }) {
  const t = T[lang];
  const pct = Math.round((result.score / Math.max(1, result.maxScore)) * 100);
  return (
    <div className="py-6 text-center">
      <p className="text-[11px] uppercase tracking-[0.25em] text-white/35">{t.score}</p>
      <p className="mt-1 font-display text-5xl font-black text-gold-300">{pct}%</p>
      <p className="mt-1 text-xs text-white/45">
        {result.score} / {result.maxScore}
      </p>
      <div className="mx-auto mt-4 flex max-w-xs justify-center gap-6 text-xs text-white/55">
        <span>
          {t.correct}: <b className="text-white">{result.correct}</b>/{result.total}
        </span>
        <span>
          {t.pointsEarned}: <b className="text-jade-300">+{result.pointsAwarded} ★</b>
        </span>
      </div>
      <button onClick={onRestart} disabled={busy} className="btn-luxe mt-5 h-10 px-5">
        {t.restart}
      </button>
    </div>
  );
}
