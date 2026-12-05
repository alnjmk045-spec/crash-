'use client';

import { useAdminData, AdminHeading, Panel, State, Th, Td, usePaged, TableTools, Pager } from '@/components/admin/AdminUI';
import { ago } from '@/lib/client';
import { SavedViews } from '@/components/admin/SavedViews';

type Row = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
  ip: string | null;
  createdAt: string;
  actor: { username: string } | null;
};

export default function AdminAudit() {
  const { data, loading, error } = useAdminData<{ items: Row[] }>('/api/admin/audit');
  const pg = usePaged(data?.items, (r, n) => `${r.action} ${r.actor?.username ?? ''} ${r.targetType ?? ''} ${r.targetId ?? ''}`.toLowerCase().includes(n), 20);

  return (
    <div>
      <AdminHeading title="سجل العمليات" subtitle="تتبّع كل إجراء إداري حساس" />
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <>
        <TableTools q={pg.q} setQ={pg.setQ} total={pg.total} all={pg.all} placeholder="بحث بالإجراء أو المنفّذ أو الهدف" />
        <SavedViews scope="audit" current={{ q: pg.q }} onApply={(params) => pg.setQ(String(params.q ?? ''))} />
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>الوقت</Th><Th>المنفّذ</Th><Th>الإجراء</Th><Th>الهدف</Th><Th>تفاصيل</Th><Th>IP</Th>
            </tr></thead>
            <tbody>
              {pg.rows.map((r) => (
                <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                  <Td className="text-xs">{ago(r.createdAt)}</Td>
                  <Td className="text-xs">{r.actor ? `@${r.actor.username}` : '—'}</Td>
                  <Td><span className="chip text-[10px]">{r.action}</span></Td>
                  <Td className="text-xs">{r.targetType}{r.targetId ? `:${r.targetId.slice(0, 8)}` : ''}</Td>
                  <Td><span className="muted block max-w-[240px] truncate text-xs">{r.metadata ? JSON.stringify(r.metadata) : '—'}</span></Td>
                  <Td className="muted text-xs">{r.ip || '—'}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </>
      )}
    </div>
  );
}
