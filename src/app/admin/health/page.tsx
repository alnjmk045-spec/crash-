'use client';

import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { ago } from '@/lib/client';
import { LEVEL_AR, type HealthLevel } from '@/lib/health';

type Row = { id: string; provider: string; action: string; message: string; createdAt: string };
type TelegramRow = { id: string; chatId: string; title: string | null; error: string | null; createdAt: string };
type LimitRow = { key: string; count: number; expiresAt: string };

type Payload = {
  status: HealthLevel;
  probes?: { database: { ok: boolean; latencyMs: number }; storage: { ok: boolean }; email: { ok: boolean } };
  generatedAt: string;
  providerErrors: number;
  providerErrorMessage: string;
  providerErrorRows: Row[];
  telegram: { total: number; failures: number; failuresRows: TelegramRow[] };
  rateLimitedKeys: number;
  rateLimitRows: LimitRow[];
  pushSubs: number;
  fcmTokens: number;
  aiError: { at: string; provider: string; model: string; status?: number; detail: string } | null;
};

const HEAD =
  'sticky top-0 whitespace-nowrap bg-ink-850/95 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-gold-200/70';

const TONE: Record<HealthLevel, 'green' | 'amber' | 'red'> = { ok: 'green', warn: 'amber', down: 'red' };

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="panel p-3">
      <p className="text-[11px] text-white/45">{label}</p>
      <p className="heading mt-1 text-xl text-white">{value}</p>
      {hint ? <p className="muted mt-1 text-[11px] leading-relaxed">{hint}</p> : null}
    </div>
  );
}

export default function AdminHealthPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/health');

  return (
    <div className="space-y-5">
      <AdminHeading
        title="صحة النظام والتكاملات"
        subtitle={
          data
            ? `قراءة فقط من سجلات المنصة. آخر تحديث ${ago(data.generatedAt)}.`
            : 'قراءة فقط: أخطاء المزودين، إشعارات تيليجرام، حدود الطلبات، وحالة الذكاء الاصطناعي.'
        }
        action={data ? <Badge tone={TONE[data.status]}>{LEVEL_AR[data.status]}</Badge> : undefined}
      />

      <State loading={loading} error={error} />

      {data ? (
        <>
          {data.probes && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat
                label="قاعدة البيانات (استعلام مباشر)"
                value={data.probes.database.ok ? `${data.probes.database.latencyMs}ms` : 'فشل'}
                hint={data.probes.database.ok ? 'زمن استعلام SELECT 1 على الاتصال الحالي' : 'الاستعلام الاختباري فشل — راجع الاتصال'}
              />
              <Stat
                label="تخزين الوسائط"
                value={data.probes.storage.ok ? 'متظبط' : 'ناقص'}
                hint={data.probes.storage.ok ? 'مفاتيح التخزين موجودة' : 'مفيش مفاتيح تخزين — الرفع متوقف'}
              />
              <Stat
                label="البريد"
                value={data.probes.email.ok ? 'متظبط' : 'ناقص'}
                hint={data.probes.email.ok ? 'مزوّد البريد متظبط' : 'مفيش مزوّد بريد — رسائل الاستعادة مش هتتبعت'}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="أخطاء المزودين (24 ساعة)" value={data.providerErrors} hint={data.providerErrorMessage} />
            <Stat
              label="إشعارات تيليجرام (24 ساعة)"
              value={`${data.telegram.failures} / ${data.telegram.total}`}
              hint="فاشلة من الإجمالي"
            />
            <Stat label="حدود طلبات نشطة" value={data.rateLimitedKeys} hint="مفاتيح ما زالت في فترة المنع" />
            <Stat
              label="قنوات الإشعارات"
              value={`${data.pushSubs} + ${data.fcmTokens}`}
              hint="اشتراك ويب + جهاز FCM"
            />
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-gold-300">حالة الذكاء الاصطناعي</h3>
            <Panel>
              {data.aiError ? (
                <div className="space-y-1 text-sm">
                  <Badge tone="amber">آخر فشل</Badge>
                  <p className="mt-2 text-white/75">
                    {data.aiError.provider} / <span className="font-mono text-[12px]" dir="ltr">{data.aiError.model}</span>
                    {data.aiError.status ? ` — HTTP ${data.aiError.status}` : ''}
                  </p>
                  <p className="text-[12px] text-white/55">{data.aiError.detail}</p>
                  <p className="text-[11px] text-white/35">{ago(data.aiError.at)} — منذ تشغيل هذه النسخة من الخادم.</p>
                </div>
              ) : (
                <p className="text-sm text-white/60">لا فشل مسجّل من مزود الذكاء الاصطناعي منذ تشغيل هذه النسخة من الخادم.</p>
              )}
            </Panel>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-gold-300">أحدث أخطاء المزودين</h3>
            <State loading={false} error={null} empty={data.providerErrorRows.length === 0} />
            {data.providerErrorRows.length > 0 ? (
              <Panel>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={HEAD}>المزود</th>
                      <th className={HEAD}>العملية</th>
                      <th className={HEAD}>الرسالة</th>
                      <th className={HEAD}>الوقت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.providerErrorRows.map((r) => (
                      <tr key={r.id} className="border-t border-white/5">
                        <td className="whitespace-nowrap px-3 py-2.5 text-sm">{r.provider}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px]" dir="ltr">{r.action}</td>
                        <td className="px-3 py-2.5 text-[12px] text-white/65">{r.message}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-gray-500">{ago(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            ) : null}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-gold-300">إشعارات تيليجرام الفاشلة</h3>
            <State loading={false} error={null} empty={data.telegram.failuresRows.length === 0} />
            {data.telegram.failuresRows.length > 0 ? (
              <Panel>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={HEAD}>العنوان</th>
                      <th className={HEAD}>المحادثة</th>
                      <th className={HEAD}>الخطأ</th>
                      <th className={HEAD}>الوقت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.telegram.failuresRows.map((r) => (
                      <tr key={r.id} className="border-t border-white/5">
                        <td className="px-3 py-2.5 text-sm">{r.title ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-white/50" dir="ltr">{r.chatId}</td>
                        <td className="px-3 py-2.5 text-[12px] text-white/65">{r.error ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-gray-500">{ago(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            ) : null}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-gold-300">حدود الطلبات النشطة</h3>
            <State loading={false} error={null} empty={data.rateLimitRows.length === 0} />
            {data.rateLimitRows.length > 0 ? (
              <Panel>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={HEAD}>المفتاح (مقنّع)</th>
                      <th className={HEAD}>العدد</th>
                      <th className={HEAD}>ينتهي</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rateLimitRows.map((r) => (
                      <tr key={r.key} className="border-t border-white/5">
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-white/60" dir="ltr">{r.key}</td>
                        <td className="px-3 py-2.5 text-sm">{r.count}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-gray-500">{ago(r.expiresAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            ) : null}
          </div>

          <p className="text-[11px] leading-relaxed text-gray-500">
            الصفحة للقراءة فقط ولا تغيّر أي إعداد. أخطاء المزودين وإشعارات تيليجرام من آخر 24 ساعة؛ مفاتيح حدود الطلبات
            مقنّعة حتى لا تظهر عناوين أو معرّفات كاملة.
          </p>
        </>
      ) : null}
    </div>
  );
}
