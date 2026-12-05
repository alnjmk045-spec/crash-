'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Transcript } from '@/components/oracle/Transcript';
import { Notice } from '@/components/oracle/Panels';
import { EmptyState, ErrorState } from '@/components/oracle/States';
import { CONVERSATION_EMPTY, CONVERSATION_PICK, EMPTY_STATES, ERROR_STATES } from '@/lib/oracle/states';
import type { OracleTurn } from '@/lib/oracle/types';

type Conversation = {
  id: string;
  userId: string | null;
  audience: string;
  title: string;
  status: string;
  ticketId: string | null;
  messageCount: number;
  fallbackCount: number;
  lastModel: string | null;
  lastMessageAt: string;
};

type Message = { id: string; role: string; content: string; model: string | null; createdAt: string };
type Summary = { summary: string; handoffRecommended: boolean; live: boolean; model: string; turns: number };
type Classification = { category: string; label: string; severity: string; confidence: number };

export default function OracleConversationsPage() {
  const [rows, setRows] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [classification, setClassification] = useState<Classification | null>(null);
  const [translation, setTranslation] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [audience, setAudience] = useState('');
  const [status, setStatus] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ scope: 'all' });
    if (q.trim()) params.set('q', q.trim());
    if (audience) params.set('audience', audience);
    if (status) params.set('status', status);
    api<{ conversations: Conversation[] }>(`/api/oracle/conversations?${params.toString()}`)
      .then((r) => {
        setRows(r.conversations);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل المحادثات'))
      .finally(() => setLoading(false));
  }, [q, audience, status]);

  useEffect(load, [load]);

  async function open(id: string) {
    setOpenId(id);
    setDetailLoading(true);
    setSummary(null);
    setClassification(null);
    setTranslation(null);
    setNote(null);
    try {
      const r = await api<{ messages: Message[] }>(`/api/oracle/conversations/${id}`);
      setMessages(r.messages);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل المحادثة');
    } finally {
      setDetailLoading(false);
    }
  }

  async function run(kind: 'summarise' | 'classify' | 'translate' | 'handoff' | 'close') {
    if (!openId) return;
    setBusy(true);
    setNote(null);
    try {
      if (kind === 'summarise') {
        const r = await api<{ summary: Summary }>(`/api/oracle/conversations/${openId}/summarise`, { method: 'POST', json: {} });
        setSummary(r.summary);
      } else if (kind === 'classify') {
        const r = await api<{ classification: Classification }>(`/api/oracle/conversations/${openId}/classify`, { method: 'POST', json: {} });
        setClassification(r.classification);
      } else if (kind === 'translate') {
        const r = await api<{ translated: string | null; reason?: string }>(`/api/oracle/conversations/${openId}/translate`, {
          method: 'POST',
          json: { target: 'en' }
        });
        setTranslation(r.translated ?? r.reason ?? 'مفيش نتيجة');
      } else if (kind === 'handoff') {
        const r = await api<{ ticketId: string; message: string }>(`/api/oracle/conversations/${openId}/handoff`, { method: 'POST', json: {} });
        setNote(`${r.message} رقم التذكرة: ${r.ticketId}`);
        load();
      } else {
        await api(`/api/oracle/conversations/${openId}`, { method: 'PATCH', json: { status: 'CLOSED' } });
        setNote('اتقفلت المحادثة.');
        load();
      }
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'العملية فشلت');
    } finally {
      setBusy(false);
    }
  }

  const turns: OracleTurn[] = messages.map((m) => ({
    id: m.id,
    role: m.role as OracleTurn['role'],
    content: m.content,
    createdAt: m.createdAt,
    model: m.model
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <section className="panel p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="heading text-base">المحادثات</h2>
          <button type="button" className="btn btn-ghost h-8 text-[11px]" onClick={load}>
            تحديث
          </button>
        </div>
        <form
          className="mb-2 space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <div className="flex gap-1.5">
            <input
              className="input h-9 flex-1 text-xs"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث في المحادثات: كلمة من العنوان أو من نص الرسائل"
              aria-label="بحث في المحادثات"
            />
            <button type="submit" className="btn btn-ghost h-9 px-2.5 text-[11px]">
              بحث
            </button>
          </div>
          <div className="flex gap-1.5">
            <select
              className="input h-8 flex-1 text-[11px]"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              aria-label="فلترة بالجمهور"
            >
              <option value="">كل الجماهير</option>
              <option value="MEMBER">MEMBER</option>
              <option value="STAFF">STAFF</option>
              <option value="SUPERVISOR">SUPERVISOR</option>
              <option value="MANAGEMENT">MANAGEMENT</option>
            </select>
            <select
              className="input h-8 flex-1 text-[11px]"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="فلترة بالحالة"
            >
              <option value="">كل الحالات</option>
              <option value="OPEN">OPEN</option>
              <option value="HANDED_OFF">HANDED_OFF</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>
        </form>

        {error && <ErrorState copy={ERROR_STATES.conversations} detail={error} onRetry={load} compact />}
        {loading ? (
          <div className="space-y-2">
            <div className="skeleton h-10 w-full" />
            <div className="skeleton h-10 w-full" />
          </div>
        ) : rows.length === 0 ? (
          q.trim() || audience || status ? (
            <p className="muted p-3 text-xs">
              مفيش محادثة مطابقة للفلتر ده. جرّب كلمة أوسع أو شيل الفلتر — المحادثات المحفوظة زي ما هي.
            </p>
          ) : (
            <EmptyState copy={EMPTY_STATES.conversations} testId="oracle-conversations-empty" />
          )
        ) : (
          <ul className="max-h-[65vh] space-y-1.5 overflow-y-auto">
            {rows.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => void open(c.id)}
                  className={`w-full rounded-xl border p-2.5 text-start text-xs transition ${
                    openId === c.id ? 'border-gold-500/40 bg-gold-500/[0.08]' : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                  }`}
                >
                  <div className="truncate font-semibold text-white/85">{c.title}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-white/40">
                    <span>{c.audience}</span>
                    <span>· {c.messageCount} رسالة</span>
                    {c.fallbackCount > 0 && <span className="text-amber-300/80">· {c.fallbackCount} بدون نموذج</span>}
                    <span className={c.status === 'HANDED_OFF' ? 'text-emerald-300/80' : ''}>· {c.status}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-4">
        {!openId ? (
          <EmptyState copy={CONVERSATION_PICK} testId="oracle-conversations-pick" />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost h-8 text-[11px]" disabled={busy} onClick={() => void run('summarise')}>
                لخّص
              </button>
              <button type="button" className="btn btn-ghost h-8 text-[11px]" disabled={busy} onClick={() => void run('classify')}>
                صنّف الشكوى
              </button>
              <button type="button" className="btn btn-ghost h-8 text-[11px]" disabled={busy} onClick={() => void run('translate')}>
                ترجم للإنجليزي
              </button>
              <button type="button" className="btn btn-gold h-8 text-[11px]" disabled={busy} onClick={() => void run('handoff')}>
                حوّل لمختص
              </button>
              <button type="button" className="btn btn-ghost h-8 text-[11px]" disabled={busy} onClick={() => void run('close')}>
                اقفل
              </button>
            </div>

            {note && <Notice tone="ok">{note}</Notice>}

            {summary && (
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs">
                <div className="mb-1 font-semibold text-white/80">
                  الملخص {summary.live ? `(نموذج: ${summary.model})` : '(تلخيص آلي بدون نموذج)'}
                </div>
                <p className="whitespace-pre-wrap text-white/70">{summary.summary}</p>
                {summary.handoffRecommended && <p className="mt-2 text-amber-300/90">مقترح: تحويل لمختص بشري.</p>}
              </div>
            )}

            {classification && (
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-white/70">
                تصنيف الشكوى: <span className="text-gold-200">{classification.label}</span> · الخطورة:{' '}
                <span className={classification.severity === 'high' ? 'text-red-300' : 'text-white/70'}>{classification.severity}</span> · الثقة:{' '}
                {Math.round(classification.confidence * 100)}%
              </div>
            )}

            {translation && (
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs">
                <div className="mb-1 font-semibold text-white/80">الترجمة</div>
                <p className="whitespace-pre-wrap text-white/70" dir="ltr">
                  {translation}
                </p>
              </div>
            )}

            {detailLoading ? (
              <div className="skeleton h-40 w-full" />
            ) : (
              <Transcript turns={turns} empty={<EmptyState copy={CONVERSATION_EMPTY} compact testId="oracle-conversation-empty" />} />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
