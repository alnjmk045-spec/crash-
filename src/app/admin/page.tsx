'use client';

import { useAdminData, AdminHeading, State } from '@/components/admin/AdminUI';
import { money, fmt } from '@/lib/client';

type Stats = {
  users: number;
  creators: number;
  videos: number;
  pendingReports: number;
  activeCampaigns: number;
  pendingEarningsCents: number;
  gameSessions: number;
  openTickets: number;
};

export default function AdminHome() {
  const { data, loading, error } = useAdminData<Stats>('/api/admin/stats');

  const tiles: { label: string; value: string }[] = data
    ? [
        { label: 'المستخدمون', value: fmt(data.users) },
        { label: 'صنّاع المحتوى', value: fmt(data.creators) },
        { label: 'فيديوهات منشورة', value: fmt(data.videos) },
        { label: 'بلاغات مفتوحة', value: fmt(data.pendingReports) },
        { label: 'حملات نشطة', value: fmt(data.activeCampaigns) },
        { label: 'أرباح معلّقة', value: money(data.pendingEarningsCents) },
        { label: 'جلسات ألعاب', value: fmt(data.gameSessions) },
        { label: 'تذاكر مفتوحة', value: fmt(data.openTickets) }
      ]
    : [];

  return (
    <div>
      <AdminHeading title="نظرة عامة" subtitle="إحصاءات المنصة المباشرة" />
      <State loading={loading} error={error} />
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="panel p-4">
              <div className="muted text-xs">{t.label}</div>
              <div className="mt-1 text-xl font-bold gold-text">{t.value}</div>
            </div>
          ))}
        </div>
      )}
      <div className="panel mt-4 p-4 text-xs leading-relaxed text-gray-400">
        العمليات المالية الحساسة (تحويل الأرباح إلى «قابل للصرف» أو «مدفوع») تتطلّب موافقة مزدوجة من موظفين مختلفين وتُسجّل في سجل العمليات.
        الصرف النقدي معطّل حتى استكمال المراجعة القانونية وربط مزوّد دفع مرخّص.
      </div>
    </div>
  );
}
