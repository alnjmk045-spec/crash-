'use client';

import Link from 'next/link';
import { useAdminData, AdminHeading, Panel, State, Th, Td } from '@/components/admin/AdminUI';
import { ago } from '@/lib/client';

type Data = {
  staff: { userId: string; username: string; departmentLabel: string; title: string; active: boolean; lastLoginAt: string | null; repliesLast7d: number; openAssigned: number; ratingAvg: number | null; ratingCount: number }[];
  tickets: { byStatus: Record<string, number>; openByDepartment: Record<string, number> };
  pendingBalanceRequests: number;
  activity: { id: string; action: string; actor: string; targetType: string | null; createdAt: string }[];
};

const STATUS: Record<string, string> = { OPEN: 'مفتوحة', PENDING_USER: 'بانتظار العميل', RESOLVED: 'محلولة', CLOSED: 'مغلقة' };

export default function Supervisor() {
  const { data, loading, error } = useAdminData<Data>('/api/admin/supervisor');
  return (
    <div className="space-y-5">
      <AdminHeading title="لوحة مشرف الإدارة" subtitle="عرض فقط. أي إضافة رصيد تُرسل كطلب للإدارة العليا" />
      <State loading={loading} error={error} empty={false} />
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {Object.entries(STATUS).map(([k, label]) => (
              <Panel key={k} className="p-3"><p className="text-xs text-white/50">{label}</p><p className="text-2xl font-bold text-gold-300">{data.tickets.byStatus[k] ?? 0}</p></Panel>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link href="/admin/tickets" className="btn btn-ghost">التذاكر</Link>
            <Link href="/admin/support-ratings" className="btn btn-ghost">التقييمات</Link>
            <Link href="/admin/balance-requests" className="btn btn-gold">طلبات الرصيد ({data.pendingBalanceRequests} معلّق)</Link>
          </div>
          <Panel>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="border-b border-[color:var(--line)]"><Th>الموظف</Th><Th>القسم</Th><Th>ردود 7 أيام</Th><Th>تذاكر مفتوحة</Th><Th>التقييم</Th><Th>آخر دخول</Th></tr></thead>
                <tbody>
                  {data.staff.map((s) => (
                    <tr key={s.userId} className="border-b border-[color:var(--line)]/50">
                      <Td>@{s.username}{!s.active && <span className="text-red-300"> (موقوف)</span>}<span className="block text-[10px] text-white/40">{s.title}</span></Td>
                      <Td className="text-xs">{s.departmentLabel}</Td>
                      <Td>{s.repliesLast7d}</Td>
                      <Td>{s.openAssigned}</Td>
                      <Td className="text-xs">{s.ratingAvg ? `${s.ratingAvg.toFixed(2)} ★ (${s.ratingCount})` : '—'}</Td>
                      <Td className="text-xs">{s.lastLoginAt ? ago(s.lastLoginAt) : '—'}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel className="p-3">
            <h2 className="heading mb-2 text-lg">آخر النشاط</h2>
            <ul className="space-y-1 text-xs text-white/70">
              {data.activity.map((a) => (<li key={a.id}>{a.action} · @{a.actor}{a.targetType ? ` · ${a.targetType}` : ''} · {ago(a.createdAt)}</li>))}
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}
