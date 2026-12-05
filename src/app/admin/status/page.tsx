'use client';

import Link from 'next/link';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { ago, fmt } from '@/lib/client';

type Service = { key: string; label: string; status: 'ok' | 'warn' | 'down' | 'manual'; detail: string; href?: string };

type Payload = {
  checkedAt: string;
  services: Service[];
  maintenance: {
    active: { id: string; scope: string; note: string | null; endsAt: string }[];
    upcoming: { id: string; scope: string; note: string | null; startsAt: string; endsAt: string }[];
  };
  queues: { payouts: number; tickets: number; drafts: number; reports: number; verifications: number };
};

const TONE: Record<Service['status'], { cls: string; label: string }> = {
  ok: { cls: 'bg-emerald-400', label: 'شغّال' },
  warn: { cls: 'bg-amber-400', label: 'ناقص إعداد' },
  down: { cls: 'bg-red-500', label: 'واقع' },
  manual: { cls: 'bg-sky-400', label: 'يدوي' }
};

/** FORTRESS STATUS: every light here comes from a check run on this request. */
export default function AdminStatusPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/status');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="STATUS — حالة الخدمات"
        subtitle="كل خدمة وحالتها الحقيقية دلوقتي، مش لون ثابت"
        action={<Link href="/admin/maintenance" className="btn-outline text-xs">نوافذ الصيانة</Link>}
      />

      <State loading={loading} error={error} empty={!loading && !error && !data?.services.length} />

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.services.map((s) => (
              <Panel key={s.key} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${TONE[s.status].cls}`} />
                      {s.label}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-white/50">{s.detail}</p>
                  </div>
                  <Badge tone={s.status === 'ok' ? 'green' : s.status === 'down' ? 'red' : s.status === 'manual' ? 'muted' : 'amber'}>
                    {TONE[s.status].label}
                  </Badge>
                </div>
                {s.href && (
                  <Link href={s.href} className="btn btn-ghost mt-3 h-8 px-2.5 text-[11px]">تفاصيل</Link>
                )}
              </Panel>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">نوافذ الصيانة</h3>
              {data.maintenance.active.length === 0 && data.maintenance.upcoming.length === 0 ? (
                <p className="py-3 text-center text-xs text-white/40">مفيش صيانة مجدولة.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {data.maintenance.active.map((w) => (
                    <li key={w.id} className="flex items-center justify-between border-t border-white/[0.06] py-1.5">
                      <span className="text-amber-200">شغالة دلوقتي · {w.scope}</span>
                      <span className="text-white/40">تنتهي {ago(w.endsAt)}</span>
                    </li>
                  ))}
                  {data.maintenance.upcoming.map((w) => (
                    <li key={w.id} className="flex items-center justify-between border-t border-white/[0.06] py-1.5">
                      <span className="text-white/70">{w.scope} · {w.note || 'بدون ملاحظة'}</span>
                      <span className="text-white/40">تبدأ {new Date(w.startsAt).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">طوابير محتاجة بشر</h3>
              <ul className="space-y-1.5 text-xs">
                {[
                  { label: 'طلبات صرف', value: data.queues.payouts, href: '/admin/withdrawals' },
                  { label: 'تذاكر مفتوحة', value: data.queues.tickets, href: '/admin/tickets' },
                  { label: 'بوستات للمراجعة', value: data.queues.drafts, href: '/admin/moderation' },
                  { label: 'بلاغات مفتوحة', value: data.queues.reports, href: '/admin/reports' },
                  { label: 'توثيقات معلّقة', value: data.queues.verifications, href: '/admin/verifications' }
                ].map((q) => (
                  <li key={q.label} className="flex items-center justify-between border-t border-white/[0.06] py-1.5">
                    <Link href={q.href} className="text-white/70 hover:text-gold-300">{q.label}</Link>
                    <Badge tone={q.value > 0 ? 'amber' : 'muted'}>{fmt(q.value)}</Badge>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <p className="text-[10px] text-white/30">
            اتفحص في {new Date(data.checkedAt).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' })} (القاهرة). إعادة تحميل الصفحة بتعيد الفحص.
          </p>
        </>
      )}
    </div>
  );
}
