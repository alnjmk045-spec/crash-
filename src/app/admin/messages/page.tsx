'use client';

import { useAdminData, AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { ago } from '@/lib/client';

type Item = {
  id: string; status: string; reason: string; details: string | null; createdAt: string; reporter: string; target: string;
  messages: { id: string; from: string; body: string; createdAt: string }[];
};

export default function AdminMessages() {
  const { data, loading, error } = useAdminData<{ items: Item[] }>('/api/admin/messages');
  return (
    <div>
      <AdminHeading title="بلاغات المحادثات" subtitle="تظهر هنا المحادثات التي أبلغ عنها المستخدمون فقط (آخر ٤٠ رسالة)" />
      <State loading={loading} error={error} empty={data?.items.length === 0} />
      <div className="space-y-4">
        {data?.items.map((it) => (
          <Panel key={it.id}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <Badge>{it.status}</Badge>
              <span>@{it.reporter} أبلغ عن @{it.target}</span>
              <span className="muted text-xs">{it.reason} · {ago(it.createdAt)}</span>
            </div>
            {it.details && <p className="muted mb-2 text-xs">{it.details}</p>}
            <div className="max-h-72 space-y-1 overflow-y-auto rounded-lg bg-black/30 p-3 text-sm">
              {it.messages.map((m) => (
                <p key={m.id}><b className="text-gold-300">@{m.from}</b> <span className="muted text-[10px]">{ago(m.createdAt)}</span><br />{m.body}</p>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
