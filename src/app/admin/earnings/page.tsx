'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, money, ago, ApiClientError } from '@/lib/client';

type Row = {
  id: string;
  amountCents: number;
  currency: string;
  status: string;
  reason: string;
  note: string | null;
  createdAt: string;
  user: { username: string };
  campaign: { name: string } | null;
};

const NEXT: Record<string, string[]> = {
  PENDING: ['VERIFIED', 'REJECTED'],
  VERIFIED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PAYABLE', 'REJECTED'],
  PAYABLE: ['PAID'],
  PAID: [],
  REJECTED: []
};

export default function AdminEarnings() {
  const { data, loading, error, reload } = useAdminData<{ items: Row[] }>('/api/admin/earnings');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [approverId, setApproverId] = useState('');

  async function move(id: string, status: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/earnings/${id}`, {
        method: 'POST',
        json: { status, ...(status === 'PAYABLE' || status === 'PAID' ? { approverId: approverId || undefined } : {}) }
      });
      setMsg('تم تحديث حالة القيد.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <AdminHeading title="سجل الأرباح" subtitle="مراجعة واعتماد أرباح المبدعين (حالات مالية)" />
      <div className="panel mb-3 flex flex-wrap items-center gap-2 p-3 text-xs">
        <span className="muted">معرّف الموظف الموافق الثاني (مطلوب لحالتي PAYABLE/PAID):</span>
        <input className="input h-8 w-64 text-xs" value={approverId} onChange={(e) => setApproverId(e.target.value)} placeholder="cuid للموظف الآخر" />
      </div>
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>المستخدم</Th><Th>المبلغ</Th><Th>السبب</Th><Th>الحالة</Th><Th>التاريخ</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                  <Td>@{r.user.username}</Td>
                  <Td className="font-semibold">{money(r.amountCents, r.currency)}</Td>
                  <Td className="text-xs">{r.reason}{r.campaign ? ` · ${r.campaign.name}` : ''}</Td>
                  <Td><Badge tone={r.status === 'PAID' ? 'green' : r.status === 'REJECTED' ? 'red' : r.status === 'PAYABLE' ? 'gold' : 'amber'}>{r.status}</Badge></Td>
                  <Td>{ago(r.createdAt)}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {(NEXT[r.status] || []).map((n) => (
                        <button
                          key={n}
                          disabled={busy === r.id}
                          onClick={() => move(r.id, n)}
                          className={`btn h-7 px-2 text-xs ${n === 'REJECTED' ? 'btn-danger' : n === 'PAID' || n === 'PAYABLE' ? 'btn-gold' : 'btn-ghost'}`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
