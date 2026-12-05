'use client';

import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { money, ago } from '@/lib/client';

type Payout = {
  id: string;
  amountCents: number;
  currency: string;
  status: string;
  method: string | null;
  reference: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  paidAt: string | null;
  note: string | null;
  user: { username: string; profile: { displayName: string | null } | null };
};

type Payload = {
  items: Payout[];
  byStatus: { status: string; _sum: { amountCents: number | null }; _count: { _all: number } }[];
  withdrawalsEnabled: boolean;
  note: string;
};

const STATUS: Record<string, { label: string; tone: 'gold' | 'green' | 'red' | 'amber' | 'muted' }> = {
  REQUESTED: { label: 'مطلوب', tone: 'amber' },
  REVIEWING: { label: 'قيد المراجعة', tone: 'gold' },
  APPROVED: { label: 'معتمد', tone: 'green' },
  PAID: { label: 'مدفوع', tone: 'green' },
  REJECTED: { label: 'مرفوض', tone: 'red' },
  CANCELLED: { label: 'ملغى', tone: 'muted' }
};

export default function AdminWithdrawals() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/withdrawals');

  return (
    <div className="space-y-5">
      <AdminHeading
        title="طلبات السحب"
        subtitle="واجهة قراءة فقط — السحب الحقيقي معطّل حتى تفعيل وضع التشغيل الحقيقي"
      />

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-4">
        <p className="text-sm font-bold text-amber-300">⚠ السحب النقدي معطّل</p>
        <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
          {data?.note ??
            'لا يمكن تنفيذ أي تحويل أموال حقيقي. هذه الشاشة تعرض الطلبات المسجّلة فقط، ولا يوجد زر صرف أو موافقة مالية.'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(data?.byStatus ?? []).map((s) => {
          const meta = STATUS[s.status] ?? { label: s.status, tone: 'muted' as const };
          return (
            <div key={s.status} className="panel p-4">
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <p className="heading mt-2 text-lg">{money(s._sum.amountCents ?? 0, 'EGP')}</p>
              <p className="text-[11px] text-gray-500">{s._count._all} طلب</p>
            </div>
          );
        })}
        {!data && (
          <div className="panel p-4 sm:col-span-2 lg:col-span-4">
            <State loading={loading} error={error} />
          </div>
        )}
      </div>

      <State loading={loading} error={error} empty={!data?.items.length} />

      {data && data.items.length > 0 ? (
        <Panel>
          <table className="w-full">
            <thead>
              <tr>
                <Th>المستخدم</Th>
                <Th>المبلغ</Th>
                <Th>الحالة</Th>
                <Th>الطريقة</Th>
                <Th>المرجع</Th>
                <Th>تاريخ الطلب</Th>
                <Th>تاريخ الصرف</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => {
                const meta = STATUS[p.status] ?? { label: p.status, tone: 'muted' as const };
                return (
                  <tr key={p.id} className="border-t border-white/5">
                    <Td>@{p.user.username}</Td>
                    <Td className="font-mono">{money(p.amountCents, p.currency)}</Td>
                    <Td>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </Td>
                    <Td className="text-xs">{p.method ?? '—'}</Td>
                    <Td className="text-[11px] text-gray-500">{p.reference ?? '—'}</Td>
                    <Td className="text-xs text-gray-500">{ago(p.requestedAt)}</Td>
                    <Td className="text-xs text-gray-500">{p.paidAt ? ago(p.paidAt) : '—'}</Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      ) : null}

      <p className="text-[11px] leading-relaxed text-gray-500">
        أي تفعيل للسحب يتطلب: تفعيل مفتاحي التشغيل (CLUB_REAL_MONEY_ENABLED و CLUB_LIVE_APPROVED)، تحقق هوية (KYC) مكتمل، مزوّد دفع موصول، وحدود
        مسؤولية للعب. حتى ذلك الحين تبقى هذه الوحدة للعرض والتتبع فقط.
      </p>
    </div>
  );
}
