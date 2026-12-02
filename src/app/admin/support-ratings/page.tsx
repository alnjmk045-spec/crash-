'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Th, Td } from '@/components/admin/AdminUI';
import { ago } from '@/lib/client';

type Data = {
  staff: { staffId: string; username: string; average: number; count: number; lastAt: string | null; distribution: number[] }[];
  recent: { id: string; staffId: string; staffUsername: string; customer: string; subject: string; rating: number; note: string | null; createdAt: string }[];
};

function Stars({ n }: { n: number }) {
  return <span className="text-gold-300" aria-label={`${n} من 5`}>{'★'.repeat(Math.round(n))}<span className="text-white/20">{'★'.repeat(5 - Math.round(n))}</span></span>;
}

export default function SupportRatings() {
  const { data, loading, error } = useAdminData<Data>('/api/admin/staff-ratings');
  const [only, setOnly] = useState<string | null>(null);
  const recent = data?.recent.filter((r) => !only || r.staffId === only) ?? [];

  return (
    <div>
      <AdminHeading title="تقييمات الدعم" subtitle="تقييم العملاء لكل موظف رد على تذاكرهم" />
      <State loading={loading} error={error} empty={!!data && data.staff.length === 0} />
      {data && data.staff.length > 0 && (
        <>
          <Panel>
            <table className="w-full">
              <thead><tr className="border-b border-[color:var(--line)]">
                <Th>الموظف</Th><Th>المتوسط</Th><Th>العدد</Th><Th>التوزيع (1-5)</Th><Th>آخر تقييم</Th>
              </tr></thead>
              <tbody>
                {data.staff.map((s) => (
                  <tr key={s.staffId} className={`cursor-pointer border-b border-[color:var(--line)] hover:bg-white/[0.03] ${only === s.staffId ? 'bg-gold-500/10' : ''}`} onClick={() => setOnly(only === s.staffId ? null : s.staffId)}>
                    <Td>@{s.username}</Td>
                    <Td><Stars n={s.average} /> <span className="text-xs">{s.average.toFixed(2)}</span></Td>
                    <Td>{s.count}</Td>
                    <Td className="text-xs">{s.distribution.join(' · ')}</Td>
                    <Td className="text-xs">{s.lastAt ? ago(s.lastAt) : '—'}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <h2 className="heading mb-2 mt-6 text-lg">آخر التقييمات{only ? ' (موظف واحد، اضغط على الصف لإلغاء الفلتر)' : ''}</h2>
          <div className="space-y-2">
            {recent.map((r) => (
              <Panel key={r.id} className="p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span><Stars n={r.rating} /> · @{r.staffUsername}</span>
                  <span className="text-xs text-white/40">{ago(r.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-white/50">من @{r.customer} · {r.subject}</p>
                {r.note && <p className="mt-1 whitespace-pre-wrap text-white/80">{r.note}</p>}
              </Panel>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
