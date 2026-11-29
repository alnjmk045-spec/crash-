'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type Row = {
  id: string;
  targetType: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporter: { username: string };
  video: { caption: string; status: string } | null;
};

export default function AdminReports() {
  const { data, loading, error, reload } = useAdminData<{ items: Row[] }>('/api/admin/reports');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function resolve(id: string, status: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/reports/${id}`, { method: 'POST', json: { status } });
      setMsg('تم تحديث البلاغ.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <AdminHeading title="البلاغات" subtitle="مراجعة بلاغات المخالفات واتخاذ إجراء" />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>المُبلِّغ</Th><Th>الهدف</Th><Th>السبب</Th><Th>الحالة</Th><Th>التاريخ</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                  <Td>@{r.reporter.username}</Td>
                  <Td>
                    <div className="text-xs">{r.targetType}</div>
                    {r.video && <div className="muted max-w-[180px] truncate text-xs">{r.video.caption}</div>}
                  </Td>
                  <Td><span className="block max-w-[200px] truncate">{r.reason}</span></Td>
                  <Td><Badge tone={r.status === 'OPEN' ? 'amber' : r.status === 'RESOLVED' ? 'green' : r.status === 'REJECTED' ? 'red' : 'muted'}>{r.status}</Badge></Td>
                  <Td>{ago(r.createdAt)}</Td>
                  <Td>
                    <div className="flex gap-1">
                      <button disabled={busy === r.id} onClick={() => resolve(r.id, 'IN_REVIEW')} className="btn btn-ghost h-7 px-2 text-xs">مراجعة</button>
                      <button disabled={busy === r.id} onClick={() => resolve(r.id, 'RESOLVED')} className="btn btn-gold h-7 px-2 text-xs">حل</button>
                      <button disabled={busy === r.id} onClick={() => resolve(r.id, 'REJECTED')} className="btn btn-ghost h-7 px-2 text-xs">رفض</button>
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
