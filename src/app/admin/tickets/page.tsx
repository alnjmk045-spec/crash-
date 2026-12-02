'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';
import { ChatTicks, TypingDots } from '@/components/ChatTicks';
import { useTicketLive } from '@/lib/useTicketLive';

type Row = {
  id: string;
  subject: string;
  category: string;
  status: string;
  updatedAt: string;
  user: { username: string };
  assigneeId?: string | null;
  assigneeUsername?: string | null;
  priority?: string;
  rating?: number | null;
  ratingNote?: string | null;
  _count: { messages: number };
};

type Detail = Row & { messages: { id: string; body: string; isStaff: boolean; createdAt: string; status?: 'sent' | 'delivered' | 'read' }[] };

export default function AdminTickets() {
  const { data, loading, error, reload } = useAdminData<{ items: Row[] }>('/api/admin/tickets');
  const [active, setActive] = useState<Detail | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const live = useTicketLive<Detail>(active?.id ?? null, true, setActive);

  async function open(id: string) {
    const r = await api<{ ticket: Detail }>(`/api/support/tickets/${id}`);
    setActive(r.ticket);
  }

  async function patch(json: Record<string, unknown>) {
    if (!active) return;
    setMsg(null);
    try {
      await api(`/api/support/tickets/${active.id}`, { method: 'PATCH', json });
      await open(active.id);
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل التحديث');
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !reply.trim()) return;
    setBusy(true);
    try {
      await api(`/api/support/tickets/${active.id}`, { method: 'POST', json: { body: reply } });
      setReply('');
      await open(active.id);
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل الإرسال');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <AdminHeading title="تذاكر الدعم" subtitle="الرد على استفسارات المستخدمين" />
      {msg && <p className="mb-2 text-sm text-red-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>الموضوع</Th><Th>المستخدم</Th><Th>التصنيف</Th><Th>الحالة</Th><Th>المسؤول</Th><Th>التقييم</Th><Th>الرسائل</Th><Th>آخر تحديث</Th><Th></Th>
            </tr></thead>
            <tbody>
              {data.items.map((t) => (
                <tr key={t.id} className="border-b border-[color:var(--line)]/50">
                  <Td><span className="block max-w-[200px] truncate">{t.subject}</span></Td>
                  <Td>@{t.user.username}</Td>
                  <Td className="text-xs">{t.category}</Td>
                  <Td><Badge tone={t.status === 'OPEN' ? 'amber' : t.status === 'RESOLVED' ? 'green' : 'muted'}>{t.status}</Badge></Td>
                  <Td className="text-xs">{t.assigneeUsername ? `@${t.assigneeUsername}` : '—'}</Td>
                  <Td className="text-xs">{t.rating ? `${'★'.repeat(t.rating)}` : '—'}</Td>
                  <Td>{t._count.messages}</Td>
                  <Td>{ago(t.updatedAt)}</Td>
                  <Td><button onClick={() => open(t.id)} className="btn btn-ghost h-7 px-2 text-xs">فتح</button></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setActive(null)}>
          <div className="fx-edge flex max-h-[85vh] w-full max-w-xl flex-col p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between border-b border-[color:var(--line)] pb-2">
              <div>
                <h3 className="font-semibold">{active.subject}</h3>
                <p className="muted text-xs">@{active.user.username} · {active.status}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost h-7 px-2 text-xs" aria-pressed={live.sound} onClick={live.toggleSound}>الصوت: {live.sound ? 'يعمل' : 'مكتوم'}</button>
                <button onClick={() => setActive(null)} className="btn btn-ghost h-7 px-2 text-xs">إغلاق</button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pb-2 text-xs">
              <button type="button" className="btn btn-ghost h-7 px-2" onClick={() => void patch({ action: 'assign', to: active.assigneeId ? 'none' : 'me' })}>
                {active.assigneeId ? `المسؤول @${active.assigneeUsername ?? ''} (إلغاء)` : 'استلام التذكرة'}
              </button>
              <select className="input h-7 w-auto py-0 text-xs" value={active.status} onChange={(e) => void patch({ action: 'status', status: e.target.value })} aria-label="الحالة">
                {['OPEN', 'PENDING_USER', 'RESOLVED', 'CLOSED'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select className="input h-7 w-auto py-0 text-xs" value={active.priority ?? 'normal'} onChange={(e) => void patch({ action: 'priority', priority: e.target.value })} aria-label="الأولوية">
                {['low', 'normal', 'high', 'urgent'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              {active.rating ? <span className="text-gold-300">تقييم العميل: {'★'.repeat(active.rating)}{active.ratingNote ? ` — ${active.ratingNote}` : ''}</span> : null}
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto py-2">
              {active.messages.map((m) => (
                <div key={m.id} className={`max-w-[85%] rounded-xl p-3 text-sm ${m.isStaff ? 'ml-auto border border-gold-400/30 bg-gold-500/15' : 'border border-white/[0.06] bg-ink-700'}`}>
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className="muted mt-1 flex items-center gap-1 text-[10px]">{m.isStaff ? 'الدعم' : 'المستخدم'} · {ago(m.createdAt)} {m.isStaff && <ChatTicks status={m.status} />}</p>
                </div>
              ))}
              {live.otherTyping && <TypingDots label="المستخدم يكتب الآن..." />}
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-[color:var(--line)] pt-3">
              <input className="input flex-1" value={reply}  onChange={(e) => { setReply(e.target.value); live.notifyTyping(); }} placeholder="ردّك..." maxLength={2000} />
              <button className="btn btn-gold" disabled={busy || !reply.trim()}>إرسال</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
