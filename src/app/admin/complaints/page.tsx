'use client';

import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError, ago, fmt } from '@/lib/client';

type Row = {
  id: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  department: string | null;
  assignee: string | null;
  username: string;
  messages: number;
  ageHours: number;
  lastMessageAt: string | null;
  lastMessage: string | null;
  reasons: string[];
};

type Payload = {
  canReply: boolean;
  complaints: Row[];
  breached: number;
  unassigned: number;
  counts: { status: string; count: number }[];
  departments: string[];
};

/**
 * Complaint management: the open tickets that need management attention —
 * urgent, transferred, unassigned, or past the 24h window.
 */
export default function AdminComplaintsPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/complaints');
  const [openId, setOpenId] = useState<string | null>(null);
  const [department, setDepartment] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function act(action: 'assign' | 'close', ticketId: string) {
    setBusy(true);
    setMsg(null);
    try {
      if (action === 'assign') {
        if (!department) throw new ApiClientError('اختار القسم الأول', 422, 'NO_DEPT');
        await api('/api/admin/complaints', { method: 'POST', json: { action, ticketId, department } });
        setMsg('تم تحويل الشكوى للقسم.');
      } else {
        if (note.trim().length < 3) throw new ApiClientError('اكتب سبب الإغلاق', 422, 'NO_NOTE');
        await api('/api/admin/complaints', { method: 'POST', json: { action, ticketId, note } });
        setMsg('تم إغلاق الشكوى وإبلاغ صاحبها.');
      }
      setOpenId(null);
      setNote('');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الإجراء');
    } finally {
      setBusy(false);
    }
  }

  const rows = data?.complaints ?? [];
  const openCount = (data?.counts ?? []).filter((c) => c.status === 'OPEN').reduce((a, c) => a + c.count, 0);

  return (
    <div className="space-y-4">
      <AdminHeading title="إدارة الشكاوى" subtitle="التذاكر المفتوحة اللي محتاجة تدخّل إداري: أولوية عالية، محوّلة، من غير مسؤول، أو فاتت 24 ساعة" />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'شكاوى محتاجة تدخّل', value: fmt(rows.length), hint: 'من إجمالي التذاكر المفتوحة' },
          { label: 'فاتت 24 ساعة', value: fmt(data?.breached ?? 0), hint: 'محتاجة رد فورًا' },
          { label: 'من غير مسؤول', value: fmt(data?.unassigned ?? 0), hint: 'لسه محدش شايلها' },
          { label: 'تذاكر مفتوحة', value: fmt(openCount), hint: 'كل التذاكر' }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      <State loading={loading} error={error} empty={!loading && !error && rows.length === 0} />

      {rows.length > 0 && (
        <Panel>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <Th>الشكوى</Th>
                <Th>صاحبها</Th>
                <Th>سبب الظهور</Th>
                <Th>العمر</Th>
                <Th>المسؤول</Th>
                {data?.canReply && <Th>إجراء</Th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-white/[0.06] align-top">
                  <Td>
                    <div className="max-w-[260px] whitespace-normal">
                      <p className="font-medium">{r.subject}</p>
                      <p className="text-[11px] text-white/40">{r.category} · {r.messages} رسالة{r.lastMessageAt ? ` · آخر حركة ${ago(r.lastMessageAt)}` : ''}</p>
                      {r.lastMessage && <p className="mt-0.5 text-[11px] text-white/50">«{r.lastMessage}»</p>}
                    </div>
                  </Td>
                  <Td><span dir="ltr">@{r.username}</span></Td>
                  <Td>
                    <div className="flex max-w-[200px] flex-wrap gap-1">
                      {r.reasons.map((x) => (
                        <Badge key={x} tone={x.includes('فاتت') ? 'red' : x === 'أولوية عالية' ? 'amber' : 'muted'}>{x}</Badge>
                      ))}
                    </div>
                  </Td>
                  <Td className="text-xs text-white/60"><span dir="ltr">{r.ageHours}h</span></Td>
                  <Td className="text-xs text-white/60">{r.assignee ?? <span className="text-amber-300">لا أحد</span>}</Td>
                  {data?.canReply && (
                    <Td>
                      {openId === r.id ? (
                        <div className="flex w-[240px] flex-col gap-1.5">
                          <select className="input h-8 text-xs" value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="القسم">
                            <option value="">اختار قسم…</option>
                            {(data.departments ?? []).map((d) => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                          <button type="button" className="btn btn-ghost h-8 text-[11px]" disabled={busy} onClick={() => act('assign', r.id)}>تحويل للقسم</button>
                          <input className="input h-8 text-xs" placeholder="سبب الإغلاق…" value={note} onChange={(e) => setNote(e.target.value)} />
                          <button type="button" className="btn btn-ghost h-8 text-[11px]" disabled={busy} onClick={() => act('close', r.id)}>إغلاق وإبلاغ</button>
                          <button type="button" className="text-[10px] text-white/40" onClick={() => setOpenId(null)}>إلغاء</button>
                        </div>
                      ) : (
                        <button type="button" className="btn btn-ghost h-8 px-2.5 text-[11px]" onClick={() => { setOpenId(r.id); setDepartment(r.department ?? ''); setNote(''); }}>
                          تصرّف
                        </button>
                      )}
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] leading-relaxed text-white/40">
            الإغلاق بيسجّل رسالة للعميل في التذكرة وبيبلّغه، وكل تحويل أو إغلاق بيتسجل في سجل العمليات باسمك.
          </p>
        </Panel>
      )}
    </div>
  );
}
