'use client';

import Link from 'next/link';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { fmt } from '@/lib/client';

type Item = {
  id: string;
  type: string;
  title: string;
  who: string;
  ageHours: number;
  amount: string | null;
  consequence: string;
  permission: string;
  canDecide: boolean;
  href: string;
};

type Payload = {
  items: Item[];
  byType: { type: string; count: number }[];
  totals: { pending: number; decidable: number; oldestHours: number };
};

/**
 * FORTRESS WORKFLOW: one approvals inbox over the approvals that already exist.
 * Each row states the consequence of approving, and links to the page that owns
 * the decision — this page never approves anything itself.
 */
export default function AdminWorkflowsPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/workflows');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="WORKFLOW — صندوق الموافقات"
        subtitle="كل موافقة معلّقة في المنصة في طابور واحد، وكل صف بيقول إيه اللي هيحصل لو اتوافق عليه"
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'موافقات معلّقة', value: fmt(data?.totals.pending ?? 0), hint: 'كل الأنواع' },
          { label: 'تقدر تقررها', value: fmt(data?.totals.decidable ?? 0), hint: 'حسب صلاحياتك' },
          { label: 'أقدم واحدة', value: data ? `${data.totals.oldestHours}h` : '—', hint: 'من ساعة الإنشاء' },
          { label: 'أنواع', value: fmt(data?.byType.length ?? 0), hint: 'طلبات رصيد، صرف، توثيق، حملات، بوستات' }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      {data && data.byType.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.byType.map((t) => (
            <span key={t.type} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs">
              {t.type} <span className="font-bold text-gold-300" dir="ltr">{fmt(t.count)}</span>
            </span>
          ))}
        </div>
      )}

      <State loading={loading} error={error} empty={!loading && !error && !data?.items.length} />

      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <Th>النوع</Th>
                <Th>الطلب</Th>
                <Th>صاحبه</Th>
                <Th>العمر</Th>
                <Th>لو اتوافق</Th>
                <Th>مين يقدر يقرر</Th>
                <Th>القرار</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((i) => (
                <tr key={`${i.type}:${i.id}`} className="border-t border-white/[0.06] align-top">
                  <Td><Badge tone="muted">{i.type}</Badge></Td>
                  <Td>
                    <div className="max-w-[220px] whitespace-normal">
                      <p className="text-sm">{i.title}</p>
                      {i.amount && <p className="text-[11px] text-gold-300" dir="ltr">{i.amount}</p>}
                    </div>
                  </Td>
                  <Td className="text-xs text-white/60"><span dir="ltr">{i.who}</span></Td>
                  <Td className="text-xs text-white/60"><span dir="ltr">{i.ageHours}h</span></Td>
                  <Td>
                    <p className="max-w-[300px] whitespace-normal text-[11px] leading-relaxed text-white/55">{i.consequence}</p>
                  </Td>
                  <Td>
                    <span className="text-[11px] text-white/45" dir="ltr">{i.permission}</span>
                    {!i.canDecide && <Badge tone="amber">مش من صلاحياتك</Badge>}
                  </Td>
                  <Td>
                    <Link href={i.href} className="btn btn-ghost h-8 px-2.5 text-[11px]">افتح صفحة القرار</Link>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] leading-relaxed text-white/40">
            الصفحة دي بتعرض بس. القرار بيتم في صفحة كل نوع، وكل قرار بيتسجل في سجل العمليات باسم اللي قرر.
            طلبات الرصيد محتاجة اعتماد المالك، وطلبات الصرف بتعدي مراجعتين.
          </p>
        </Panel>
      )}
    </div>
  );
}
