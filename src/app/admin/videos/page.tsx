'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, fmt, ago, ApiClientError } from '@/lib/client';

type Row = {
  id: string;
  caption: string;
  status: string;
  visibility: string;
  viewCount: number;
  likeCount: number;
  createdAt: string;
  author: { username: string };
};

export default function AdminVideos() {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useAdminData<{ items: Row[] }>(
    `/api/admin/videos${status ? `?status=${status}` : ''}`
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function moderate(id: string, next: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/videos/${id}`, { method: 'POST', json: { status: next } });
      setMsg('تم تحديث حالة الفيديو.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <AdminHeading
        title="الفيديوهات"
        subtitle="مراجعة المحتوى وحظره عند المخالفة"
        action={
          <select className="input h-9 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">الكل</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="PENDING">PENDING</option>
            <option value="BLOCKED">BLOCKED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        }
      />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>الفيديو</Th><Th>المؤلف</Th><Th>الحالة</Th><Th>الظهور</Th><Th>الإعجابات</Th><Th>أُنشئ</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((v) => (
                <tr key={v.id} className="border-b border-[color:var(--line)]/50">
                  <Td><span className="block max-w-[240px] truncate">{v.caption || '—'}</span></Td>
                  <Td>@{v.author.username}</Td>
                  <Td><Badge tone={v.status === 'PUBLISHED' ? 'green' : v.status === 'BLOCKED' || v.status === 'REJECTED' ? 'red' : 'amber'}>{v.status}</Badge></Td>
                  <Td>{fmt(v.viewCount)}</Td>
                  <Td>{fmt(v.likeCount)}</Td>
                  <Td>{ago(v.createdAt)}</Td>
                  <Td>
                    <div className="flex gap-1">
                      {v.status !== 'PUBLISHED' && (
                        <button disabled={busy === v.id} onClick={() => moderate(v.id, 'PUBLISHED')} className="btn btn-ghost h-7 px-2 text-xs">نشر</button>
                      )}
                      {v.status !== 'BLOCKED' && (
                        <button disabled={busy === v.id} onClick={() => moderate(v.id, 'BLOCKED')} className="btn btn-danger h-7 px-2 text-xs">حظر</button>
                      )}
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
