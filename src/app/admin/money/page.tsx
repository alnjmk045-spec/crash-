'use client';

import Link from 'next/link';
import { useAdminData, AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { ago } from '@/lib/client';

type Row = { id: string; who: string; amount: string; since: string; note: string };
type Queue = { key: string; label: string; desk: string; count: number; rows: Row[] };
type Payload = { queues: Queue[]; total: number };

/**
 * One screen for every money decision waiting on a person.
 *
 * The decisions themselves stay on the desk that owns them, because each one
 * has its own rules (a payout needs a second approver, a top-up needs the money
 * confirmed, a commission can be held). What was missing was a single place to
 * see that something is waiting at all.
 */
export default function AdminMoney() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/money');

  return (
    <div className="space-y-5">
      <AdminHeading
        title="كل المال"
        subtitle={data ? `${data.total} قرار مستني · كل طابور وتحته الشاشة اللي بتقرر فيه` : 'كل قرار مالي مستني في مكان واحد'}
      />

      {loading && <State loading error={null} />}
      {error && <State loading={false} error={error} />}

      {(data?.queues ?? []).map((q) => (
        <Panel key={q.key}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">{q.label}</h2>
              <Badge tone={q.count > 0 ? 'amber' : 'muted'}>{q.count}</Badge>
            </div>
            <Link href={q.desk} className="text-[11px] font-semibold text-gold-300 hover:text-gold-200">
              افتح الشاشة ←
            </Link>
          </div>

          {q.count === 0 ? (
            <p className="py-4 text-center text-xs text-white/35">مفيش حاجة مستنية هنا.</p>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {q.rows.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs text-white/85">{r.who || '—'}</p>
                    <p className="truncate text-[10px] text-white/35">{r.note}</p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p className="text-xs font-bold text-gold-300">{r.amount}</p>
                    <p className="text-[10px] text-white/30">{ago(r.since)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      ))}

      <p className="text-center text-[11px] text-white/30">
        القرار نفسه بيتاخد في شاشته: الصرف محتاج موافقة تانية، والشحن محتاج تأكيد إن الفلوس وصلت.
      </p>
    </div>
  );
}
