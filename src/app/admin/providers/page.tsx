'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type Provider = {
  id: string;
  slug: string;
  name: string;
  adapter: string;
  status: string;
  demoOnly: boolean;
  createdAt: string;
  _count: { games: number };
};

type Log = { id: string; level: string; message: string; createdAt: string };

type Payload = { items: Provider[]; logs: Log[] };

export default function AdminProviders() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/providers');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  async function run(slug: string, action: 'sync' | 'status') {
    setBusy(slug + action);
    setMsg('');
    try {
      await api('/api/admin/providers', { method: 'POST', json: { slug, action } });
      setMsg(action === 'sync' ? 'تمت مزامنة الكتالوج.' : 'تم تحديث الحالة.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الطلب');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <AdminHeading title="المزوّدون" subtitle="طبقة المحوّلات — تكاملات تجريبية فقط حتى اعتماد التراخيص" />
      <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
        لا يوجد أي تكامل مع مزوّد خارجي حقيقي. المحوّل الحالي تجريبي بالكامل، وكل ألعابه تعمل بالنقاط فقط. أي ربط
        بمزوّد مرخّص يتطلب موافقة قانونية وتوقيع عقد قبل التفعيل.
      </div>
      {msg ? <p className="text-xs text-gold-300">{msg}</p> : null}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 ? (
        <Panel>
          <table className="w-full">
            <thead>
              <tr>
                <Th>المزوّد</Th>
                <Th>المحوّل</Th>
                <Th>الحالة</Th>
                <Th>ألعاب</Th>
                <Th>النوع</Th>
                <Th>إجراءات</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} className="border-t border-white/5">
                  <Td>
                    {p.name}
                    <span className="ms-2 text-[11px] text-gray-500">{p.slug}</span>
                  </Td>
                  <Td className="font-mono text-xs">{p.adapter}</Td>
                  <Td>
                    <Badge tone={p.status === 'ACTIVE' ? 'green' : p.status === 'DEGRADED' ? 'amber' : 'red'}>
                      {p.status}
                    </Badge>
                  </Td>
                  <Td>{p._count.games}</Td>
                  <Td>{p.demoOnly ? <Badge tone="gold">تجريبي</Badge> : <Badge tone="green">مرخّص</Badge>}</Td>
                  <Td>
                    <div className="flex gap-2">
                      <button
                        className="btn-outline text-xs"
                        disabled={busy !== null}
                        onClick={() => run(p.slug, 'sync')}
                      >
                        مزامنة
                      </button>
                      <button
                        className="btn-outline text-xs"
                        disabled={busy !== null}
                        onClick={() => run(p.slug, 'status')}
                      >
                        فحص
                      </button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}

      <div>
        <h3 className="mb-2 text-sm font-bold text-gold-300">سجل المزوّدين</h3>
        {data && data.logs.length > 0 ? (
          <Panel>
            <ul className="space-y-1.5 text-xs">
              {data.logs.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 border-t border-white/5 py-1.5">
                  <span className="text-gray-300">{l.message}</span>
                  <span className="shrink-0 text-gray-500">
                    {l.level} · {ago(l.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <p className="muted text-xs">لا توجد سجلات بعد.</p>
        )}
      </div>
    </div>
  );
}
