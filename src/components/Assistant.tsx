'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { cn } from '@/lib/utils';

type Turn = { role: 'user' | 'assistant'; content: string };

type Viewer = {
  displayName: string;
  points: number;
  levelName: string;
  remaining: number;
  nextThreshold: number | null;
} | null;

const SUGGESTIONS = [
  'إزاي أجمع نقاط أسرع؟',
  'أنا في أي مستوى VIP وإيه المطلوب للمستوى اللي بعده؟',
  'إزاي أرفع فيديو ياخد مشاهدات أكتر؟',
  'إيه الألعاب الموجودة وإزاي أكسب منها؟',
  'إزاي أحوّل النقاط لفلوس؟'
];

const GREETING =
  'أهلاً بيك في FORTRESS 👋 أنا فورتريس، مساعد المنصة. اسألني عن النقاط، مستويات VIP، الألعاب، أو إزاي ترفع فيديو يوصل لناس أكتر.';

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [live, setLive] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState<Viewer>(null);
  const [unread, setUnread] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ live: boolean }>('/api/ai/chat')
      .then((r) => setLive(Boolean(r.live)))
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [turns, busy, open]);

  async function send(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true);
    setInput('');
    const history = turns.slice(-6);
    setTurns((prev) => [...prev, { role: 'user', content: text }]);
    try {
      const r = await api<{ answer: string; live: boolean; viewer: Viewer }>('/api/ai/chat', {
        method: 'POST',
        json: { message: text, history }
      });
      setTurns((prev) => [...prev, { role: 'assistant', content: r.answer }]);
      if (r.viewer) setViewer(r.viewer);
      setLive(Boolean(r.live));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'حصلت مشكلة — جرّب تاني.';
      setTurns((prev) => [...prev, { role: 'assistant', content: msg }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* Launcher --------------------------------------------------------- */}
      <button
        onClick={() => {
          setOpen((o) => !o);
          setUnread(false);
        }}
        aria-label="مساعد فورتريس"
        className={cn(
          'fixed bottom-20 end-4 z-50 flex items-center gap-2 rounded-full border border-gold-500/40 bg-gold-sheen px-4 py-3 text-ink-950 shadow-gold transition hover:scale-[1.03] lg:bottom-6',
          open && 'pointer-events-none opacity-0'
        )}
      >
        <span className="relative grid h-6 w-6 place-items-center">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
            <path d="M12 2 4 6v6c0 5 3.4 8.9 8 10 4.6-1.1 8-5 8-10V6l-8-4Zm0 4.2 4 2v3.6c0 3.1-1.9 5.6-4 6.4-2.1-.8-4-3.3-4-6.4V8.2l4-2Z" />
          </svg>
          {unread && (
            <span className="absolute -end-1 -top-1 h-2 w-2 rounded-full bg-ruby-500 ring-2 ring-gold-300" />
          )}
        </span>
        <span className="text-sm font-bold">مساعد فورتريس</span>
      </button>

      {/* Panel ------------------------------------------------------------ */}
      {open && (
        <div className="fixed inset-x-2 bottom-20 z-50 sm:inset-x-auto sm:end-4 sm:w-[380px] lg:bottom-6">
          <div className="flex h-[70vh] max-h-[560px] flex-col overflow-hidden rounded-2xl border border-gold-500/25 bg-ink-900 shadow-card">
            <div className="flex items-center justify-between border-b border-white/[0.07] bg-ink-850/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gold-sheen text-ink-950">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                    <path d="M12 2 4 6v6c0 5 3.4 8.9 8 10 4.6-1.1 8-5 8-10V6l-8-4Z" />
                  </svg>
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">مساعد فورتريس</p>
                  <p className="flex items-center gap-1 text-[10px] text-white/40">
                    <span className={cn('h-1.5 w-1.5 rounded-full', live ? 'bg-jade-400' : 'bg-gold-400')} />
                    {live ? 'AI مباشر' : 'محرك المنصة الذكي'}
                  </p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="text-white/40 hover:text-white" aria-label="إغلاق">
                ✕
              </button>
            </div>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
              <Bubble role="assistant">{GREETING}</Bubble>

              {viewer && (
                <div className="rounded-xl border border-gold-500/20 bg-gold-500/[0.06] p-3 text-[11px] text-white/70">
                  <p className="font-semibold text-gold-200">
                    {viewer.displayName} — {viewer.levelName}
                  </p>
                  <p className="mt-1">
                    رصيدك {viewer.points.toLocaleString('ar-EG')} نقطة
                    {viewer.nextThreshold
                      ? ` · باقي ${viewer.remaining.toLocaleString('ar-EG')} نقطة للمستوى اللي بعده`
                      : ' · وصلت لأعلى مستوى 👑'}
                  </p>
                </div>
              )}

              {turns.length === 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="rounded-full border border-white/10 bg-ink-850 px-2.5 py-1 text-[11px] text-white/70 transition hover:border-gold-500/40 hover:text-gold-200"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {turns.map((t, i) => (
                <Bubble key={i} role={t.role}>
                  {t.content}
                </Bubble>
              ))}

              {busy && (
                <div className="flex items-center gap-1.5 ps-1 text-[11px] text-white/40">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold-400" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold-400 [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold-400 [animation-delay:240ms]" />
                  بيفكر…
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex gap-2 border-t border-white/[0.07] p-3"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="اسأل عن أي حاجة في المنصة…"
                className="input text-sm"
                maxLength={1000}
              />
              <button disabled={busy || !input.trim()} className="btn-gold px-3" aria-label="إرسال">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12 20 4l-6 16-3-6-7-2Z" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function Bubble({ role, children }: { role: 'user' | 'assistant'; children: React.ReactNode }) {
  return (
    <div className={cn('flex', role === 'user' ? 'justify-start' : 'justify-end')}>
      <div
        className={cn(
          'max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed',
          role === 'user'
            ? 'bg-gold-500/15 text-gold-100 ring-1 ring-gold-500/25'
            : 'bg-ink-850 text-white/85 ring-1 ring-white/[0.06]'
        )}
      >
        {children}
      </div>
    </div>
  );
}
