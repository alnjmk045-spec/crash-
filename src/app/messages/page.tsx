'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, ago, ApiClientError } from '@/lib/client';
import { Avatar } from '@/components/Avatar';
import { ChatTicks, TypingDots } from '@/components/ChatTicks';
import { sfx, soundEnabled, setSoundEnabled } from '@/lib/sfx';

type Conv = { username: string; displayName: string; avatarUrl: string | null; lastBody: string; lastAt: string; lastMine: boolean; unread: number; blocked: boolean };
type Msg = { id: string; mine: boolean; body: string; createdAt: string; status?: 'sent' | 'delivered' | 'read' };
type Thread = {
  peer: { username: string; displayName: string; avatarUrl: string | null };
  messages: Msg[];
  peerTyping: boolean;
  blockedByMe: boolean;
  canSend: boolean;
};

const MAX = 1000;
const REASONS: [string, string][] = [['spam', 'رسائل مزعجة'], ['harassment', 'إساءة أو مضايقة'], ['scam', 'احتيال'], ['inappropriate', 'محتوى غير لائق'], ['other', 'سبب آخر']];

function Inner() {
  const params = useSearchParams();
  const router = useRouter();
  const active = params.get('u') || '';
  const [convs, setConvs] = useState<Conv[]>([]);
  const [dmEnabled, setDmEnabled] = useState(true);
  const [thread, setThread] = useState<Thread | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sound, setSound] = useState(true);
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState('');
  const lastIncoming = useRef<string | null>(null);
  const lastTypingSent = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const unreadPrev = useRef(0);

  useEffect(() => {
    setSound(soundEnabled());
  }, []);

  const loadList = useCallback(async () => {
    try {
      const r = await api<{ items: Conv[]; dmEnabled: boolean; totalUnread: number }>('/api/messages');
      setConvs(Array.isArray(r.items) ? r.items : []);
      setDmEnabled(r.dmEnabled);
      if (r.totalUnread > unreadPrev.current && !active) sfx.message();
      unreadPrev.current = r.totalUnread;
    } catch {
      /* signed out or offline */
    }
  }, [active]);

  const loadThread = useCallback(async () => {
    if (!active) return;
    try {
      const r = await api<Thread>(`/api/messages/${encodeURIComponent(active)}`);
      if (!r || !Array.isArray(r.messages) || !r.peer) throw new Error('bad thread');
      const lastIn = [...r.messages].reverse().find((m) => !m.mine)?.id ?? null;
      if (lastIncoming.current !== null && lastIn && lastIn !== lastIncoming.current) sfx.message();
      lastIncoming.current = lastIn ?? '';
      setThread(r);
      setError('');
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل المحادثة');
    }
  }, [active]);

  useEffect(() => {
    void loadList();
    const t = window.setInterval(() => void loadList(), 8000);
    return () => window.clearInterval(t);
  }, [loadList]);

  useEffect(() => {
    lastIncoming.current = null;
    setThread(null);
    void loadThread();
    // Poll fast while a chat is open so ticks and typing feel live.
    const t = window.setInterval(() => void loadThread(), 2500);
    return () => window.clearInterval(t);
  }, [loadThread]);

  useEffect(() => {
    try {
      endRef.current?.scrollIntoView({ block: 'end' });
    } catch {
      /* old webview */
    }
  }, [thread?.messages.length, thread?.peerTyping]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !active) return;
    setText('');
    try {
      await api(`/api/messages/${encodeURIComponent(active)}`, { method: 'POST', json: { body } });
      await loadThread();
      void loadList();
    } catch (err) {
      setText(body);
      setError(err instanceof ApiClientError ? err.message : 'تعذّر الإرسال');
    }
  }

  function onType(v: string) {
    setText(v.slice(0, MAX));
    const now = Date.now();
    if (active && v && now - lastTypingSent.current > 3000) {
      lastTypingSent.current = now;
      void api(`/api/messages/${encodeURIComponent(active)}/typing`, { method: 'POST', json: {} }).catch(() => null);
    }
  }

  async function toggleBlock() {
    if (!thread) return;
    const block = !thread.blockedByMe;
    if (block && !window.confirm('حظر هذا المستخدم؟ لن يستطيع مراسلتك.')) return;
    await api(`/api/messages/${encodeURIComponent(active)}/block`, { method: 'POST', json: { block } }).catch(() => null);
    await loadThread();
    void loadList();
  }

  async function report(reason: string) {
    setReporting(false);
    try {
      await api(`/api/messages/${encodeURIComponent(active)}/report`, { method: 'POST', json: { reason } });
      setNote('تم إرسال البلاغ لفريق الإشراف.');
    } catch (err) {
      setNote(err instanceof ApiClientError ? err.message : 'تعذّر إرسال البلاغ');
    }
  }

  async function toggleDm() {
    const next = !dmEnabled;
    setDmEnabled(next);
    await api('/api/messages', { method: 'PATCH', json: { dmEnabled: next } }).catch(() => setDmEnabled(!next));
  }

  return (
    <main className="container-fx py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="heading text-2xl">الرسائل</h1>
        <div className="flex items-center gap-2 text-xs">
          <button type="button" className="chip" aria-pressed={sound} onClick={() => { setSoundEnabled(!sound); setSound(!sound); }}>
            الصوت: {sound ? 'يعمل' : 'مكتوم'}
          </button>
          <button type="button" className="chip" aria-pressed={dmEnabled} onClick={toggleDm}>
            استقبال الرسائل: {dmEnabled ? 'مفتوح' : 'مغلق'}
          </button>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className={`panel p-2 ${active ? 'hidden lg:block' : ''}`}>
          {convs.length === 0 && <p className="muted p-4 text-sm">لا توجد محادثات بعد. ابحث عن مستخدم وافتح ملفه لبدء محادثة.</p>}
          <ul className="space-y-1">
            {convs.map((c) => (
              <li key={c.username}>
                <Link href={`/messages?u=${c.username}`} className={`flex items-center gap-3 rounded-xl p-3 hover:bg-white/5 ${active === c.username ? 'bg-white/10' : ''}`}>
                  <Avatar src={c.avatarUrl} name={c.displayName} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{c.displayName}</span>
                      <span className="muted shrink-0 text-[10px]">{ago(c.lastAt)}</span>
                    </span>
                    <span className="muted block truncate text-xs">{c.blocked ? 'محظور' : `${c.lastMine ? 'أنت: ' : ''}${c.lastBody ?? ''}`}</span>
                  </span>
                  {c.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-bold text-black">{c.unread}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className={`panel flex min-h-[460px] flex-col p-3 ${active ? '' : 'hidden lg:flex'}`}>
          {!active ? (
            <p className="muted m-auto text-sm">اختر محادثة.</p>
          ) : !thread ? (
            <p className="muted m-auto text-sm">{error || 'جارٍ التحميل...'}</p>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  <button type="button" className="chip lg:hidden" onClick={() => router.push('/messages')}>رجوع</button>
                  <Link href={`/u/${thread.peer.username}`} className="flex items-center gap-2">
                    <Avatar src={thread.peer.avatarUrl} name={thread.peer.displayName} size={36} />
                    <span>
                      <span className="block text-sm font-semibold">{thread.peer.displayName}</span>
                      <span className="block text-[11px] text-white/45">@{thread.peer.username}</span>
                    </span>
                  </Link>
                </div>
                <div className="flex gap-2 text-xs">
                  <button type="button" className="chip" onClick={() => setReporting((v) => !v)}>إبلاغ</button>
                  <button type="button" className="chip" onClick={toggleBlock}>{thread.blockedByMe ? 'إلغاء الحظر' : 'حظر'}</button>
                </div>
              </div>
              {reporting && (
                <div className="mb-2 flex flex-wrap gap-2 rounded-xl bg-white/5 p-2 text-xs">
                  {REASONS.map(([k, l]) => (
                    <button key={k} type="button" className="chip" onClick={() => void report(k)}>{l}</button>
                  ))}
                </div>
              )}
              {note && <p className="mb-2 text-xs text-gold-300">{note}</p>}
              <div className="flex-1 space-y-2 overflow-y-auto py-2" style={{ maxHeight: '55vh' }}>
                {thread.messages.map((m) => (
                  <div key={m.id} className={`flex ${m.mine ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm ${m.mine ? 'bg-gold-500/20' : 'bg-ink-700'}`}>
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/40">
                        {ago(m.createdAt)}
                        {m.mine && <ChatTicks status={m.status} />}
                      </p>
                    </div>
                  </div>
                ))}
                {thread.peerTyping && (
                  <div className="flex justify-end">
                    <TypingDots label="يكتب الآن..." />
                  </div>
                )}
                <div ref={endRef} />
              </div>
              {error && <p className="text-xs text-red-300">{error}</p>}
              {thread.canSend ? (
                <form onSubmit={send} className="flex gap-2 border-t border-white/10 pt-3">
                  <input className="input flex-1" value={text} onChange={(e) => onType(e.target.value)} placeholder="اكتب رسالة..." maxLength={MAX} />
                  <button className="btn btn-gold" disabled={!text.trim()}>إرسال</button>
                </form>
              ) : (
                <p className="muted border-t border-white/10 pt-3 text-sm">لا يمكن إرسال رسائل في هذه المحادثة.</p>
              )}
              <p className="mt-1 text-end text-[10px] text-white/30">{text.length}/{MAX}</p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
