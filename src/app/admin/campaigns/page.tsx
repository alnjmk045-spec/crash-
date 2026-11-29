'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, money, ago, ApiClientError } from '@/lib/client';

type Row = {
  id: string;
  name: string;
  status: string;
  placement: string;
  budgetCents: number;
  spentCents: number;
  createdAt: string;
  advertiser: { companyName: string; verified: boolean } | null;
  owner: { username: string };
  creatives: { id: string }[];
};

export default function AdminCampaigns() {
  const { data, loading, error, reload } = useAdminData<{ items: Row[] }>('/api/admin/campaigns');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function review(id: string, status: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/campaigns/${id}`, { method: 'POST', json: { status } });
      setMsg('تم تحديث حالة الحملة.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <AdminHeading title="الحملات الإعلانية" subtitle="مراجعة واعتماد الحملات قبل النشر" />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>الحملة</Th><Th>المعلن</Th><Th>الموضع</Th><Th>الميزانية</Th><Th>المصروف</Th><Th>الحالة</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id} className="border-b border-[color:var(--line)]/50">
                  <Td>
                    <div className="max-w-[180px] truncate font-medium">{c.name}</div>
                    <div className="muted text-xs">{ago(c.createdAt)} · {c.creatives.length} تصميم</div>
                  </Td>
                  <Td>{c.advertiser?.companyName || `@${c.owner.username}`}</Td>
                  <Td className="text-xs">{c.placement}</Td>
                  <Td>{money(c.budgetCents)}</Td>
                  <Td>{money(c.spentCents)}</Td>
                  <Td><Badge tone={c.status === 'ACTIVE' ? 'green' : c.status === 'PENDING_REVIEW' ? 'amber' : c.status === 'REJECTED' ? 'red' : 'muted'}>{c.status}</Badge></Td>
                  <Td>
                    <div className="flex gap-1">
                      <button disabled={busy === c.id} onClick={() => review(c.id, 'ACTIVE')} className="btn btn-gold h-7 px-2 text-xs">اعتماد</button>
                      <button disabled={busy === c.id} onClick={() => review(c.id, 'PAUSED')} className="btn btn-ghost h-7 px-2 text-xs">إيقاف</button>
                      <button disabled={busy === c.id} onClick={() => review(c.id, 'REJECTED')} className="btn btn-danger h-7 px-2 text-xs">رفض</button>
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
