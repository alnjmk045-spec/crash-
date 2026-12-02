'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import { wantsHuman } from '@/lib/handoff-intent';

type Tick = 'sent' | 'delivered' | 'read' | 'failed';
type Turn = { role: 'user' | 'assistant' | 'system'; content: string; at?: number; tick?: Tick; name?: string | null; cta?: 'handoff' };

type TicketMessageDto = {
  id: string;
  body: string;
  isStaff: boolean;
  kind?: string;
  authorName?: string | null;
  createdAt: string;
  status?: Tick;
};

type Viewer = {
  displayName: string;
  points: number;
  levelName: string;
  remaining: number;
  nextThreshold: number | null;
} | null;

type HandoffState = 'idle' | 'busy' | 'done' | 'error';

const SUGGESTIONS = [
  'إزاي أجمع نقاط أسرع؟',
  'أنا في أي مستوى VIP وإيه المطلوب للمستوى اللي بعده؟',
  'إزاي أرفع فيديو ياخد مشاهدات أكتر؟',
  'إيه الألعاب الموجودة وإزاي أكسب منها؟',
  'إزاي أحوّل النقاط لفلوس؟'
];

const GREETING =
  'أهلًا بيك في FORTRESS 👋 أنا فورتريس، مساعد المنصة. اسألني عن النقاط، مستويات VIP، الألعاب، أو إزاي ترفع فيديو يوصل لناس أكتر. ولو محتاج مساعدة بشرية، اضغط «تحويل لموظف» في أي وقت.';

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [live, setLive] = useState(false);
  const [provider, setProvider] = useState<string>('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState<Viewer>(null);
  const [unread, setUnread] = useState(true);
  const [handoff, setHandoff] = useState<HandoffState>('idle');
  const [handoffMsg, setHandoffMsg] = useState('');
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [ticketStatus, setTicketStatus] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [viewingHistory, setViewingHistory] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  function toTurns(messages: TicketMessageDto[]): Turn[] {
    return messages.map((m) => {
      const at = new Date(m.createdAt).getTime();
      if (m.kind === 'system') return { role: 'system' as const, content: m.body, at };
      if (m.isStaff) return { role: 'assistant' as const, content: m.body, at, name: m.authorName ?? 'فريق الدعم' };
      return { role: 'user' as const, content: m.body, at, tick: m.status ?? 'sent' };
    });
  }

  // Read-only view of a closed conversation; history stays reachable from the bubble.
  async function viewHistory(id: string) {
    try {
      const r = await api<{ ticket: { messages: TicketMessageDto[] } }>(`/api/support/tickets/${id}`);
      setTurns(toTurns(r.ticket.messages));
      setViewingHistory(true);
    } catch {
      // gone or logged out
    }
  }

  async function closeChat() {
    if (!ticketId) return;
    try {
      await api(`/api/support/tickets/${ticketId}`, { method: 'PATCH', json: { action: 'close' } });
      // Next open starts fresh; the closed conversation stays under "عرض السجل".
      setHistoryId(ticketId);
      setTicketId(null);
      setTicketStatus(null);
      setTurns([]);
      setHandoff('idle');
      setHandoffMsg('');
      setConfirmClose(false);
    } catch (e) {
      setConfirmClose(false);
      const msg = e instanceof Error ? e.message : 'تعذّر إنهاء المحادثة — جرّب تاني.';
      setTurns((prev) => [...prev, { role: 'assistant', content: msg, at: Date.now() }]);
    }
  }

  // The staff conversation lives server-side on the ticket, so reopening the
  // bubble (or the app, or another device) restores it for the logged-in user.
  async function loadTicket(id: string) {
    try {
      const r = await api<{ ticket: { id: string; status: string; messages: TicketMessageDto[] } }>(`/api/support/tickets/${id}`);
      setTicketId(r.ticket.id);
      setTicketStatus(r.ticket.status);
      setHandoff('done');
      setTurns(toTurns(r.ticket.messages));
    } catch {
      // Logged out or ticket gone - the bubble simply stays in AI mode.
    }
  }

  useEffect(() => {
    api<{ items: { id: string; status: string }[] }>('/api/support/tickets')
      .then((r) => {
        const latest = r.items?.[0];
        if (!latest) return;
        if (latest.status === 'CLOSED') setHistoryId(latest.id);
        else loadTicket(latest.id);
      })
      .catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Light polling keeps an open staff conversation live without websockets.
  useEffect(() => {
    if (!open || !ticketId) return;
    const timer = setInterval(() => loadTicket(ticketId), 15000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ticketId]);

  useEffect(() => {
    api<{ live: boolean; provider?: string }>('/api/ai/chat')
      .then((r) => {
        setLive(Boolean(r.live));
        setProvider(r.provider || '');
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [turns, busy, open, handoff]);

  async function send(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true);
    setInput('');
    const history = turns.slice(-6).map(({ role, content }) => ({ role, content }));
    const at = Date.now();
    const setTick = (tick: Tick) =>
      setTurns((prev) => prev.map((t) => (t.at === at && t.role === 'user' ? { ...t, tick } : t)));
    setTurns((prev) => [...prev, { role: 'user', content: text, at, tick: 'sent' }]);
    const deliveredTimer = setTimeout(() => setTick('delivered'), 450);
    // Inside an active staff conversation the message goes to the ticket, not the AI.
    if (ticketId && ticketStatus !== 'CLOSED') {
      try {
        await api(`/api/support/tickets/${ticketId}`, { method: 'POST', json: { body: text } });
        clearTimeout(deliveredTimer);
        setTick('delivered');
        await loadTicket(ticketId);
      } catch (e) {
        clearTimeout(deliveredTimer);
        setTick('failed');
        const msg = e instanceof Error ? e.message : 'حصلت مشكلة — جرّب تاني.';
        setTurns((prev) => [...prev, { role: 'assistant', content: msg, at: Date.now() }]);
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const r = await api<{ answer: string; live: boolean; provider?: string; viewer: Viewer }>('/api/ai/chat', {
        method: 'POST',
        json: { message: text, history }
      });
      clearTimeout(deliveredTimer);
      setTick('read');
      setTurns((prev) => [...prev, { role: 'assistant', content: r.answer, at: Date.now(), cta: wantsHuman(text) ? 'handoff' : undefined }]);
      if (r.viewer) setViewer(r.viewer);
      setLive(Boolean(r.live));
      if (r.provider) setProvider(r.provider);
    } catch (e) {
      clearTimeout(deliveredTimer);
      setTick('failed');
      const msg = e instanceof Error ? e.message : 'حصلت مشكلة — جرّب تاني.';
      setTurns((prev) => [...prev, { role: 'assistant', content: msg, at: Date.now() }]);
    } finally {
      setBusy(false);
    }
  }

  async function escalate() {
    if (handoff === 'busy' || handoff === 'done') return;
    setHandoff('busy');
    setHandoffMsg('');
    try {
      const r = await api<{ ticket: { id: string }; message: string }>('/api/ai/handoff', {
        method: 'POST',
        json: {
          reason: 'طلب المستخدم التحدث إلى موظف من داخل فقاعة المساعد.',
          transcript: turns.slice(-30)
        }
      });
      setTicketId(r.ticket?.id ?? null);
      setHandoffMsg(r.message || 'تم تحويل المحادثة إلى فريق الدعم.');
      setHandoff('done');
      if (r.ticket?.id) await loadTicket(r.ticket.id);
    } catch (e) {
      const msg =
        e instanceof ApiClientError && e.status === 401
          ? 'لازم تسجّل الدخول الأول عشان نحوّل المحادثة لموظف.'
          : e instanceof Error
            ? e.message
            : 'تعذّر التحويل — جرّب تاني.';
      setHandoffMsg(msg);
      setHandoff('error');
    }
  }

  const statusLabel = ticketId
    ? ticketStatus === 'CLOSED'
      ? 'محادثة دعم مغلقة'
      : 'محادثة مع فريق الدعم'
    : live
      ? provider
        ? `AI مباشر · ${provider}`
        : 'AI مباشر'
      : 'محرك المنصة الذكي';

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
          'group fixed bottom-20 end-4 z-50 flex items-center gap-2 rounded-full border border-gold-500/40 bg-gold-sheen px-4 py-3 text-ink-950 shadow-gold transition hover:scale-[1.03] lg:bottom-6',
          open && 'pointer-events-none opacity-0'
        )}
      >
        <span className="relative grid h-6 w-6 place-items-center">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
            <path d="M12 2 4 6v6c0 5 3.4 8.9 8 10 4.6-1.1 8-5 8-10V6l-8-4Zm0 4.2 4 2v3.6c0 3.1-1.9 5.6-4 6.4-2.1-.8-4-3.3-4-6.4V8.2l4-2Z" />
          </svg>
          {unread && (
            <span className="absolute -end-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-ruby-500 ring-2 ring-gold-300" />
          )}
        </span>
        <span className="text-sm font-bold">مساعد فورتريس</span>
      </button>

      {/* Panel ------------------------------------------------------------ */}
      {open && (
        <div className="fixed inset-x-2 bottom-20 z-50 sm:inset-x-auto sm:end-4 sm:w-[390px] lg:bottom-6">
          <div className="flex h-[74vh] max-h-[600px] flex-col overflow-hidden rounded-2xl border border-gold-500/25 bg-ink-900 shadow-card">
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
                    {statusLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {ticketId && !viewingHistory && (
                  confirmClose ? (
                    <span className="flex items-center gap-1 rounded-lg border border-ruby-500/40 bg-ruby-500/10 px-1.5 py-1">
                      <button onClick={closeChat} className="text-[10px] font-bold text-ruby-300 hover:text-ruby-200">تأكيد الإنهاء</button>
                      <button onClick={() => setConfirmClose(false)} className="px-1 text-[10px] text-white/50 hover:text-white" aria-label="تراجع">✕</button>
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmClose(true)}
                      className="rounded-lg border border-white/15 bg-white/[0.04] px-2 py-1 text-[10px] font-bold text-white/60 transition hover:border-ruby-500/40 hover:text-ruby-300"
                      title="إنهاء المحادثة وبدء محادثة جديدة لاحقًا"
                    >
                      إنهاء
                    </button>
                  )
                )}
                <button
                  onClick={escalate}
                  disabled={handoff === 'busy' || handoff === 'done'}
                  className="rounded-lg border border-gold-500/30 bg-gold-500/10 px-2 py-1 text-[10px] font-bold text-gold-200 transition hover:bg-gold-500/20 disabled:opacity-50"
                  title="تحويل إلى موظف خدمة عملاء"
                >
                  {handoff === 'busy' ? '…' : handoff === 'done' ? '✓ موظف' : '👤 موظف'}
                </button>
                <button onClick={() => setOpen(false)} className="px-1 text-white/40 hover:text-white" aria-label="إغلاق">
                  ✕
                </button>
              </div>
            </div>

            {viewingHistory && (
              <div className="flex items-center justify-between border-b border-white/[0.07] bg-ink-850/60 px-3 py-1.5 text-[11px] text-white/60">
                <span>سجل محادثة سابقة (مغلقة)</span>
                <button
                  onClick={() => {
                    setViewingHistory(false);
                    setTurns([]);
                  }}
                  className="font-semibold text-gold-300 hover:text-gold-200"
                >
                  رجوع للمحادثة الجديدة ←
                </button>
              </div>
            )}
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
              {!viewingHistory && <Bubble role="assistant">{GREETING}</Bubble>}
              {!viewingHistory && historyId && !ticketId && (
                <div className="flex justify-center">
                  <button
                    onClick={() => viewHistory(historyId)}
                    className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] text-white/55 transition hover:border-gold-500/40 hover:text-gold-200"
                  >
                    محادثتك السابقة مغلقة · عرض السجل
                  </button>
                </div>
              )}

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

              {turns.map((t, i) =>
                t.role === 'system' ? (
                  <div key={i} className="flex justify-center">
                    <span className="rounded-full bg-white/[0.05] px-3 py-1 text-center text-[10px] text-white/45">{t.content}</span>
                  </div>
                ) : (
                  <div key={i}>
                    <Bubble role={t.role} at={t.at} tick={t.tick} name={t.name}>
                      {t.content}
                    </Bubble>
                    {t.cta === 'handoff' && handoff !== 'done' && !ticketId && (
                      <div className="mt-1 flex justify-end">
                        <button
                          onClick={escalate}
                          disabled={handoff === 'busy'}
                          className="rounded-full border border-gold-500/40 bg-gold-500/10 px-3 py-1.5 text-[11px] font-bold text-gold-200 transition hover:bg-gold-500/20 disabled:opacity-50"
                        >
                          {handoff === 'busy' ? '… بيحوّل' : '👤 تحويل لخدمة العملاء'}
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}

              {busy && (
                <div className="flex justify-end" role="status" aria-live="polite">
                  <div className="flex items-center gap-2 rounded-2xl rounded-ee-md bg-ink-850 px-3 py-2 text-[11px] text-white/55 ring-1 ring-white/[0.06]">
                    <span className="flex gap-1">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold-400" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold-400 [animation-delay:120ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold-400 [animation-delay:240ms]" />
                    </span>
                    فورتريس بيكتب…
                  </div>
                </div>
              )}

              {handoff === 'done' && handoffMsg && (
                <div className="rounded-xl border border-jade-400/30 bg-jade-400/[0.08] p-3 text-[11.5px] leading-relaxed text-jade-300">
                  <p className="font-bold">✓ تم التحويل لموظف خدمة العملاء</p>
                  <p className="mt-1 text-white/70">{handoffMsg}</p>
                  {ticketId && (
                    <a href="/support" className="mt-2 inline-block font-semibold text-gold-300 hover:text-gold-200">
                      متابعة التذكرة →
                    </a>
                  )}
                </div>
              )}

              {handoff === 'error' && (
                <div className="rounded-xl border border-ruby-500/30 bg-ruby-500/[0.08] p-3 text-[11.5px] leading-relaxed text-ruby-300">
                  {handoffMsg}
                </div>
              )}
            </div>

            {handoff !== 'done' && !ticketId && !viewingHistory && (
              <div className="border-t border-white/[0.05] px-3 py-2">
                <button
                  onClick={escalate}
                  disabled={handoff === 'busy'}
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-[11px] font-semibold text-white/60 transition hover:border-gold-500/40 hover:text-gold-200 disabled:opacity-50"
                >
                  👤 محتاج مساعدة بشرية؟ حوّل المحادثة لموظف خدمة عملاء
                </button>
              </div>
            )}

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
                placeholder={viewingHistory ? 'محادثة مغلقة — للعرض فقط' : 'اسأل عن أي حاجة في المنصة…'}
                className="input text-sm"
                maxLength={1000}
                disabled={viewingHistory}
              />
              <button disabled={busy || !input.trim() || viewingHistory} className="btn-gold px-3" aria-label="إرسال">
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

function Ticks({ tick }: { tick: Tick }) {
  if (tick === 'failed') return <span className="text-ruby-300" title="لم تُرسل">!</span>;
  const double = tick !== 'sent';
  return (
    <span
      className={cn('inline-flex', tick === 'read' ? 'text-sky-300' : 'text-white/45')}
      title={tick === 'sent' ? 'اتبعتت' : tick === 'delivered' ? 'وصلت' : 'اتقرت'}
      aria-label={tick === 'sent' ? 'اتبعتت' : tick === 'delivered' ? 'وصلت' : 'اتقرت'}
    >
      <svg viewBox="0 0 20 12" className="h-2.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m1 6.5 3.5 3.5L11 2.5" />
        {double && <path d="m8 9.5 1 .9L16 2.5" />}
      </svg>
    </span>
  );
}

function Bubble({
  role,
  children,
  at,
  tick,
  name
}: {
  role: 'user' | 'assistant';
  children: React.ReactNode;
  at?: number;
  tick?: Tick;
  name?: string | null;
}) {
  const time = at ? new Date(at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <div className={cn('flex', role === 'user' ? 'justify-start' : 'justify-end')}>
      <div
        className={cn(
          'max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed',
          role === 'user'
            ? 'rounded-ss-md bg-gold-500/15 text-gold-100 ring-1 ring-gold-500/25'
            : 'rounded-ee-md bg-ink-850 text-white/85 ring-1 ring-white/[0.06]'
        )}
      >
        {name && <p className="mb-0.5 text-[10px] font-bold text-gold-300">{name} · دعم فورتريس</p>}
        {children}
        {(time || tick) && (
          <span className="mt-1 flex items-center justify-end gap-1 text-[9px] text-white/35">
            {time}
            {role === 'user' && tick && <Ticks tick={tick} />}
          </span>
        )}
      </div>
    </div>
  );
}
