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
 *
 * Only queues with something in them get a card. An empty queue still appears,
 * but as one line in a compact list: five full cards saying "nothing here"
 * pushed the one queue that did have work off the first phone screen.
 */
export default function AdminMoney() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/money');

  const queues = data?.queues ?? [];
  const busy = queues.filter((q) => q.count > 0);
  const idle = queues.filter((q) => q.count === 0);
  const total = data?.total ?? 0;

  return (
    <div className="space-y-5">
      <AdminHeading
        title="كل المال"
        subtitle={
          data
            ? total > 0
              ? `${total} قرار مستني حد · كل طابور وتحته الشاشة اللي بتحسمه`
              : 'مفيش قرار مالي مستني حد دلوقتي'
            : 'كل قرار مالي مستني في مكان واحد'
        }
      />

      {loading && <State loading error={null} />}
      {error && <State loading={false} error={error} />}

      {data && busy.length === 0 && (
        <Panel>
          <p className="text-center text-xs text-white/45">
            مفيش طابور فيه حاجة مستنية. الشاشة اللي بتحسم كل واحد فيهم تحت.
          </p>
        </Panel>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
      {busy.map((q) => (
        <Panel key={q.key}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">{q.label}</h2>
              <Badge tone="amber">{q.count}</Badge>
            </div>
            <Link href={q.desk} className="text-[11px] font-semibold text-gold-300 hover:text-gold-200">
              افتح الشاشة ←
            </Link>
          </div>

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

          {q.count > q.rows.length && (
            <p className="mt-2 text-[10px] text-white/30">
              فيه {q.count - q.rows.length} غيرهم على الشاشة.
            </p>
          )}
        </Panel>
      ))}
      </div>

      {idle.length > 0 && (
        <Panel>
          <p className="mb-1 text-[11px] font-semibold text-white/50">
            {busy.length > 0 ? 'وفاضي دلوقتي' : 'الطوابير'}
          </p>
          <ul className="divide-y divide-white/[0.04]">
            {idle.map((q) => (
              <li key={q.key}>
                <Link href={q.desk} className="flex items-center justify-between gap-2 py-2 text-xs text-white/55 hover:text-white">
                  <span className="truncate">{q.label}</span>
                  <span className="shrink-0 text-[11px] text-white/30">0 ←</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <p className="text-center text-[11px] text-white/30">
        القرار نفسه بيتاخد في شاشته: الصرف محتاج موافقة تانية، والشحن محتاج تأكيد إن الفلوس وصلت.
      </p>
    </div>
  );
}
