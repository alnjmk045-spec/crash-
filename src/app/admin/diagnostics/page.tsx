'use client';

import { AdminHeading, Badge, Panel, State, Th, Td, useAdminData } from '@/components/admin/AdminUI';

type Payload = {
  runtime: {
    node: string;
    env: string;
    region: string | null;
    deployment: string | null;
    branch: string | null;
    uptimeSeconds: number;
  };
  database: {
    ok: boolean;
    latencyMs: number;
    error: string | null;
    migrations: { migration_name: string; finished_at: string | null }[];
    migrationsError: string | null;
  };
  config: {
    storage: boolean;
    email: boolean;
    cronSecret: boolean;
    payoutsEnabled: boolean;
    aiProvider: boolean;
    push: boolean;
  };
  counts: { users: number; videos: number; openTickets: number; pendingPayouts: number | null; openReports: number } | null;
  countsError: string | null;
  lastAudit: { action: string; createdAt: string; targetType: string | null }[];
  lastAuditError: string | null;
};

const CONFIG_LABEL: Record<keyof Payload['config'], string> = {
  storage: 'التخزين السحابي',
  email: 'البريد الصادر',
  cronSecret: 'سر المهام المجدولة',
  payoutsEnabled: 'طلبات السحب',
  aiProvider: 'مزوّد الذكاء الاصطناعي',
  push: 'إشعارات الأجهزة'
};

function fmt(dt: string | null) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * SYSTEM DIAGNOSTICS — what this deployment actually is, read from the running
 * process and the database. Configuration rows are booleans on purpose: the
 * page answers "is it set up", never "what is the key".
 */
export default function DiagnosticsPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/diagnostics');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="تشخيص النظام"
        subtitle="بيانات التشغيل وقاعدة البيانات والإعدادات كما هي الآن، لا تقديرات"
      />

      <State loading={loading} error={error} empty={false} />

      {data && (
        <>
          <Panel>
            <h3 className="heading mb-3 text-sm">التشغيل</h3>
            <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div><span className="muted text-xs">Node</span><div dir="ltr" className="font-mono">{data.runtime.node}</div></div>
              <div><span className="muted text-xs">البيئة</span><div dir="ltr" className="font-mono">{data.runtime.env}</div></div>
              <div><span className="muted text-xs">المنطقة</span><div dir="ltr" className="font-mono">{data.runtime.region ?? '—'}</div></div>
              <div><span className="muted text-xs">آخر نشر</span><div dir="ltr" className="font-mono">{data.runtime.deployment ?? '—'}</div></div>
              <div><span className="muted text-xs">الفرع</span><div dir="ltr" className="font-mono">{data.runtime.branch ?? '—'}</div></div>
              <div><span className="muted text-xs">مدة تشغيل العملية</span><div>{data.runtime.uptimeSeconds} ثانية</div></div>
            </div>
          </Panel>

          <Panel>
            <h3 className="heading mb-3 text-sm">قاعدة البيانات</h3>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Badge tone={data.database.ok ? 'green' : 'red'}>{data.database.ok ? 'متاحة' : 'غير متاحة'}</Badge>
              <span className="muted text-xs">زمن الاستجابة: {data.database.latencyMs} مللي ثانية</span>
              {data.database.error && <span className="text-xs text-red-300">{data.database.error}</span>}
            </div>
            <h4 className="heading mt-4 mb-2 text-xs">آخر الترحيلات المطبَّقة</h4>
            {data.database.migrationsError ? (
              <p className="text-sm text-red-300">تعذّرت قراءة جدول الترحيلات: {data.database.migrationsError}</p>
            ) : data.database.migrations.length === 0 ? (
              <p className="muted text-sm">جدول الترحيلات فارغ.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {data.database.migrations.map((m) => (
                  <li key={m.migration_name} className="flex flex-wrap justify-between gap-2">
                    <span dir="ltr" className="font-mono">{m.migration_name}</span>
                    <span className="muted">{fmt(m.finished_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <h3 className="heading mb-3 text-sm">الإعدادات</h3>
            <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(CONFIG_LABEL) as (keyof Payload['config'])[]).map((key) => (
                <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--line)] px-3 py-2">
                  <span>{CONFIG_LABEL[key]}</span>
                  <Badge tone={data.config[key] ? 'green' : 'muted'}>{data.config[key] ? 'مضبوط' : 'غير مضبوط'}</Badge>
                </div>
              ))}
            </div>
            <p className="muted mt-3 text-xs">
              «مضبوط» تعني أن المتغيّرات المطلوبة موجودة، ولا تعني أن المزوّد يعمل الآن. لصحة المزوّدين افتح صفحة الصحة.
            </p>
          </Panel>

          <Panel>
            <h3 className="heading mb-3 text-sm">أرقام الآن</h3>
            {data.countsError || !data.counts ? (
              <p className="text-sm text-red-300">
                تعذّرت قراءة الأرقام: {data.countsError ?? 'لا توجد بيانات'} — لا نعرض صفرًا مكان قراءة فاشلة.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                <div><div className="muted text-xs">المستخدمون</div><div className="text-lg font-bold">{data.counts.users}</div></div>
                <div><div className="muted text-xs">الفيديوهات</div><div className="text-lg font-bold">{data.counts.videos}</div></div>
                <div><div className="muted text-xs">تذاكر مفتوحة</div><div className="text-lg font-bold">{data.counts.openTickets}</div></div>
                {typeof data.counts.pendingPayouts === 'number' && (
                  <div><div className="muted text-xs">سحب معلّق</div><div className="text-lg font-bold">{data.counts.pendingPayouts}</div></div>
                )}
                <div><div className="muted text-xs">بلاغات مفتوحة</div><div className="text-lg font-bold">{data.counts.openReports}</div></div>
              </div>
            )}
          </Panel>

          <Panel>
            <h3 className="heading mb-3 text-sm">آخر العمليات</h3>
            {data.lastAuditError ? (
              <p className="text-sm text-red-300">تعذّرت قراءة سجل العمليات: {data.lastAuditError}</p>
            ) : data.lastAudit.length === 0 ? (
              <p className="muted text-sm">لا توجد عمليات مسجّلة.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr><Th>الإجراء</Th><Th>الهدف</Th><Th>الوقت</Th></tr>
                </thead>
                <tbody>
                  {data.lastAudit.map((a, i) => (
                    <tr key={`${a.action}-${a.createdAt}-${i}`} className="border-b border-ink-800/60">
                      <Td className="font-mono text-xs"><span dir="ltr">{a.action}</span></Td>
                      <Td className="text-xs">{a.targetType ?? '—'}</Td>
                      <Td className="text-xs">{fmt(a.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
