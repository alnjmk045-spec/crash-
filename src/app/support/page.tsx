'use client';

import { useEffect, useState } from 'react';
import { ChatMedia } from '@/components/ChatMedia';
import { uploadChatMedia } from '@/lib/client-upload';
import { api, ago, ApiClientError } from '@/lib/client';
import { ChatTicks, TypingDots } from '@/components/ChatTicks';
import { useTicketLive } from '@/lib/useTicketLive';

type Ticket = {
  id: string;
  subject: string;
  category: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
  rating?: number | null;
  ratingNote?: string | null;
  imageAllowed?: boolean;
};

type Message = {
  id: string;
  body: string;
  mediaUrl?: string | null;
  isStaff: boolean;
  kind?: string;
  authorName?: string | null;
  createdAt: string;
  userId: string;
  status?: 'sent' | 'delivered' | 'read';
};

type TicketDetail = Ticket & { messages: Message[]; user?: { username: string } };

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'general', label: 'عام' },
  { value: 'account', label: 'الحساب' },
  { value: 'content', label: 'المحتوى' },
  { value: 'ads', label: 'الإعلانات' },
  { value: 'earnings', label: 'الأرباح' },
  { value: 'technical', label: 'تقني' }
];

const STATUS_AR: Record<string, string> = {
  OPEN: 'مفتوحة',
  PENDING_USER: 'بانتظار ردّك',
  RESOLVED: 'تم الحل',
  CLOSED: 'مغلقة'
};

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [active, setActive] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [body, setBody] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const live = useTicketLive<TicketDetail>(active?.id ?? null, false, setActive);

  function loadTickets() {
    api<{ items: Ticket[] }>('/api/support/tickets')
      .then((r) => setTickets(r.items))
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل التذاكر'))
      .finally(() => setLoading(false));
  }

  useEffect(loadTickets, []);

  async function openTicket(id: string) {
    const r = await api<{ ticket: TicketDetail }>(`/api/support/tickets/${id}`);
    setActive(r.ticket);
  }

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ ticket: TicketDetail }>('/api/support/tickets', {
        method: 'POST',
        json: { subject, category, body }
      });
      setSubject('');
      setBody('');
      setCategory('general');
      loadTickets();
      setActive(r.ticket);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إنشاء التذكرة');
    } finally {
      setBusy(false);
    }
  }

  async function sendImage(file: File | undefined) {
    if (!active || !file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setError('الصورة لازم تكون JPG أو PNG أو WebP');
    setBusy(true);
    try {
      const url = await uploadChatMedia(file, 'image');
      await api(`/api/support/tickets/${active.id}`, { method: 'POST', json: { body: '', mediaUrl: url } });
      await openTicket(active.id);
      loadTickets();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : err instanceof Error ? err.message : 'تعذّر إرسال الصورة');
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !reply.trim()) return;
    setBusy(true);
    try {
      await api(`/api/support/tickets/${active.id}`, { method: 'POST', json: { body: reply } });
      setReply('');
      await openTicket(active.id);
      loadTickets();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إرسال الرد');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container-fx py-8">
      <h1 className="heading text-2xl sm:text-3xl">الدعم والمساعدة</h1>
      <p className="muted mt-1 text-sm">افتح تذكرة وسيتواصل معك فريق الدعم.</p>

      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <form onSubmit={createTicket} className="panel space-y-3 p-4">
            <h2 className="font-semibold">تذكرة جديدة</h2>
            <input className="input" placeholder="الموضوع" value={subject} onChange={(e) => setSubject(e.target.value)} required minLength={3} maxLength={120} />
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <textarea className="input min-h-24" placeholder="اشرح مشكلتك..." value={body} onChange={(e) => setBody(e.target.value)} required minLength={5} maxLength={2000} />
            <button className="btn btn-gold w-full" disabled={busy}>{busy ? 'جارٍ الإرسال...' : 'إرسال التذكرة'}</button>
          </form>

          <div className="panel p-2">
            <h2 className="px-2 py-2 text-sm font-semibold">تذاكري</h2>
            {loading && <div className="skeleton m-2 h-16" />}
            {!loading && tickets.length === 0 && <p className="muted p-3 text-sm">لا توجد تذاكر.</p>}
            <ul className="space-y-1">
              {tickets.map((tk) => (
                <li key={tk.id}>
                  <button
                    onClick={() => openTicket(tk.id)}
                    className={`w-full rounded-lg p-3 text-right transition hover:bg-ink-700 ${active?.id === tk.id ? 'bg-ink-700' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{tk.subject}</span>
                      <span className="chip shrink-0 text-[10px]">{STATUS_AR[tk.status] || tk.status}</span>
                    </div>
                    <span className="muted mt-1 block text-xs">{ago(tk.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="panel flex min-h-[400px] flex-col p-4">
          {!active ? (
            <div className="m-auto text-center">
              <p className="muted text-sm">اختر تذكرة لعرض المحادثة أو أنشئ تذكرة جديدة.</p>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between border-b border-[color:var(--line)] pb-3">
                <div>
                  <h2 className="font-semibold">{active.subject}</h2>
                  <p className="muted text-xs">{STATUS_AR[active.status] || active.status} · {ago(active.createdAt)}</p>
                </div>
                <button type="button" className="chip text-xs" aria-pressed={live.sound} onClick={live.toggleSound}>الصوت: {live.sound ? 'يعمل' : 'مكتوم'}</button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto py-2">
                {active.messages.map((m) => m.kind === 'system' ? (
                  <div key={m.id} className="flex justify-center">
                    <span className="rounded-full bg-white/[0.05] px-3 py-1 text-center text-[10px] text-white/45">{m.body}</span>
                  </div>
                ) : (
                  <div key={m.id} className={`max-w-[85%] rounded-xl p-3 text-sm ${m.isStaff ? 'ml-auto bg-gold-500/15' : 'bg-ink-700'}`}>
                    <ChatMedia url={m.mediaUrl} type="image" />
                    {m.mediaUrl && m.body === '📷 صورة' ? null : <p className="whitespace-pre-wrap">{m.body}</p>}
                    <p className="muted mt-1 flex items-center gap-1 text-[10px]">{m.isStaff ? `${m.authorName ?? 'فريق الدعم'} · فريق الدعم` : 'أنت'} · {ago(m.createdAt)} {!m.isStaff && <ChatTicks status={m.status} />}</p>
                  </div>
                ))}
                {live.otherTyping && <TypingDots label="فريق الدعم يكتب الآن..." />}
              </div>
              {active.messages.some((m) => m.isStaff) && (
                <RatingBox
                  key={`${active.id}:${active.rating ?? 0}`}
                  ticketId={active.id}
                  rating={active.rating ?? 0}
                  note={active.ratingNote ?? ''}
                  prompt={(active.status === 'RESOLVED' || active.status === 'CLOSED') && !active.rating}
                  onDone={() => openTicket(active.id)}
                />
              )}
              {active.status === 'CLOSED' ? (
                <p className="muted border-t border-[color:var(--line)] pt-3 text-sm">التذكرة مغلقة.</p>
              ) : (
                <form onSubmit={sendReply} className="flex gap-2 border-t border-[color:var(--line)] pt-3">
                  <input className="input flex-1" placeholder="اكتب ردّك..." value={reply} onChange={(e) => { setReply(e.target.value); live.notifyTyping(); }} maxLength={2000} />
                  {active.imageAllowed ? (
                    <label className={`btn btn-ghost cursor-pointer ${busy ? 'opacity-50' : ''}`} title="إرسال صورة">
                      📷
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy} onChange={(e) => { void sendImage(e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                  ) : null}
                  <button className="btn btn-gold" disabled={busy || !reply.trim()}>إرسال</button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}

function RatingBox({ ticketId, rating, note, prompt, onDone }: { ticketId: string; rating: number; note: string; prompt: boolean; onDone: () => void }) {
  const [stars, setStars] = useState(rating);
  const [text, setText] = useState(note);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function submit() {
    if (!stars) return;
    setBusy(true);
    setErr('');
    try {
      await api(`/api/support/tickets/${ticketId}`, { method: 'PATCH', json: { action: 'rate', rating: stars, note: text.trim() || undefined } });
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذّر إرسال التقييم');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={`rounded-xl border p-3 text-sm ${prompt ? 'border-gold-400/50 bg-gold-500/10' : 'border-[color:var(--line)]'}`} role="group" aria-label="تقييم الدعم">
      <p className="text-xs font-semibold text-gold-200">
        {rating ? 'تقييمك لفريق الدعم (تقدر تعدّله)' : prompt ? 'تذكرتك اتحلّت. قيّم خدمة فريق الدعم' : 'قيّم خدمة فريق الدعم'}
      </p>
      <div className="mt-1 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n}`} className={`text-2xl ${n <= stars ? 'text-gold-300' : 'text-white/25'}`} onClick={() => setStars(n)}>★</button>
        ))}
      </div>
      <input className="input mt-2 w-full text-xs" placeholder="تعليق (اختياري)" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />
      {err && <p className="mt-1 text-xs text-red-300">{err}</p>}
      <button type="button" className="btn btn-gold mt-2 !px-4 !py-1.5 text-xs" disabled={!stars || busy} onClick={submit}>
        {rating ? 'تحديث التقييم' : 'إرسال التقييم'}
      </button>
    </div>
  );
}
