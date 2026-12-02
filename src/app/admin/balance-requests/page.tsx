'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Th, Td, Badge, usePaged, TableTools, Pager } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type Item = {
  id: string; requester: string; target: string; kind: string; amount: number; note: string; status: string;
  reviewer: string | null; reviewNote: string | null; createdAt: string; decidedAt: string | null;
};

function fmt(kind: string, amount: number) {
  return kind === 'CASH' ? `${(amount / 100).toLocaleString('en-US')} جنيه` : kind === 'POINTS' ? `${amount.toLocaleString('en-US')} نقطة` : `${amount.toLocaleString('en-US')} (محفظة مكافآت)`;
}

export default function BalanceRequests() {
  const { data, loading, error, reload } = useAdminData<{ canApprove: boolean; items: Item[] }>('/api/admin/balance-requests');
  const pg = usePaged(data?.items, (i, n) => `${i.requester} ${i.target} ${i.kind} ${i.status} ${i.note}`.toLowerCase().includes(n), 15);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState({ target: '', kind: 'POINTS', amount: '', note: '' });

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    setMsg('');
    try {
      await api('/api/admin/balance-requests', { method: 'PATCH', json: { id, approve } });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل');
    } finally {
      setBusy(null);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      const raw = Number(form.amount);
      await api('/api/admin/balance-requests', {
        method: 'POST',
        json: { target: form.target, kind: form.kind, amount: form.kind === 'CASH' ? Math.round(raw * 100) : Math.round(raw), note: form.note }
      });
      setForm({ target: '', kind: 'POINTS', amount: '', note: '' });
      setMsg('تم إرسال الطلب للموافقة.');
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل الإرسال');
    }
  }

  return (
    <div>
      <AdminHeading title="طلبات الرصيد" subtitle="أي إضافة رصيد من غير الإدارة العليا تحتاج موافقة قبل التنفيذ" />
      {msg && <p className="mb-2 text-sm text-gold-200">{msg}</p>}
      {data && !data.canApprove && (
        <form onSubmit={create} className="panel mb-4 grid gap-2 p-3 sm:grid-cols-5">
          <input className="input" placeholder="@المستخدم أو الإيميل" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} required />
          <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="POINTS">نقاط (حتى 10,000)</option><option value="CASH">جنيه (حتى 1,000)</option>
          </select>
          <input className="input" type="number" min="1" placeholder="المبلغ" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          <input className="input" placeholder="السبب (مطلوب)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} minLength={3} maxLength={300} required />
          <button className="btn btn-gold">إرسال للموافقة</button>
        </form>
      )}
      <State loading={loading} error={error} empty={!!data && data.items.length === 0} />
      {data && data.items.length > 0 && (
        <>
        <TableTools q={pg.q} setQ={pg.setQ} total={pg.total} all={pg.all} placeholder="بحث بالطالب أو المستخدم أو الحالة" />
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-[color:var(--line)]">
                <Th>الطالب</Th><Th>المستخدم</Th><Th>المبلغ</Th><Th>السبب</Th><Th>الحالة</Th><Th>المراجع</Th><Th>الوقت</Th><Th></Th>
              </tr></thead>
              <tbody>
                {pg.rows.map((i) => (
                  <tr key={i.id} className="border-b border-[color:var(--line)]/50">
                    <Td>@{i.requester}</Td><Td>@{i.target}</Td><Td>{fmt(i.kind, i.amount)}</Td>
                    <Td className="max-w-[220px] text-xs">{i.note}</Td>
                    <Td><Badge tone={i.status === 'PENDING' ? 'amber' : i.status === 'APPROVED' ? 'green' : 'muted'}>{i.status}</Badge></Td>
                    <Td className="text-xs">{i.reviewer ? `@${i.reviewer}` : '—'}</Td>
                    <Td className="text-xs">{ago(i.createdAt)}</Td>
                    <Td>
                      {data.canApprove && i.status === 'PENDING' && (
                        <span className="flex gap-1">
                          <button className="btn btn-gold h-7 px-2 text-xs" disabled={busy === i.id} onClick={() => decide(i.id, true)}>اعتماد</button>
                          <button className="btn btn-ghost h-7 px-2 text-xs" disabled={busy === i.id} onClick={() => decide(i.id, false)}>رفض</button>
                        </span>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </>
      )}
    </div>
  );
}
