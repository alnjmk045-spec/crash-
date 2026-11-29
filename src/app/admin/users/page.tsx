'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type Row = {
  id: string;
  email: string;
  username: string;
  role: string;
  status: string;
  isRoot: boolean;
  pointsBalance: number;
  createdAt: string;
  lastLoginAt: string | null;
  profile: { displayName: string; isCreator: boolean } | null;
  _count: { videos: number; followsTo: number };
};

export default function AdminUsers() {
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useAdminData<{ items: Row[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function setStatus(id: string, status: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/users/${id}`, { method: 'POST', json: { status } });
      setMsg('تم التحديث.');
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
        title="المستخدمون"
        subtitle="عرض وإدارة حالة الحسابات"
        action={
          <form onSubmit={(e) => { e.preventDefault(); reload(); }} className="flex gap-2">
            <input className="input h-9 text-sm" placeholder="بحث بالبريد أو الاسم" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn btn-ghost h-9 text-sm">بحث</button>
          </form>
        }
      />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>المستخدم</Th><Th>الدور</Th><Th>الحالة</Th><Th>النقاط</Th><Th>فيديوهات</Th><Th>آخر دخول</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u.id} className="border-b border-[color:var(--line)]/50">
                  <Td>
                    <div className="font-medium">{u.profile?.displayName || u.username}</div>
                    <div className="muted text-xs">@{u.username} · {u.email}</div>
                  </Td>
                  <Td>{u.isRoot ? <Badge tone="gold">المالك</Badge> : u.role}</Td>
                  <Td>
                    <Badge tone={u.status === 'ACTIVE' ? 'green' : u.status === 'SUSPENDED' ? 'amber' : 'red'}>{u.status}</Badge>
                  </Td>
                  <Td>{u.pointsBalance}</Td>
                  <Td>{u._count.videos}</Td>
                  <Td>{u.lastLoginAt ? ago(u.lastLoginAt) : '—'}</Td>
                  <Td>
                    {u.isRoot ? (
                      <span className="muted text-xs">محمي</span>
                    ) : (
                      <select
                        className="input h-8 text-xs"
                        value={u.status}
                        disabled={busy === u.id}
                        onChange={(e) => setStatus(u.id, e.target.value)}
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                        <option value="BANNED">BANNED</option>
                      </select>
                    )}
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
