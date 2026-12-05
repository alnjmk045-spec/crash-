'use client';

import Link from 'next/link';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { ago } from '@/lib/client';
import { KIND_LABEL, LEVEL_LABEL, type RiskLevel, type Signal, type SignalKind } from '@/lib/fraud-lab';

type Payload = {
  windowHours: number;
  viewWindowDays: number;
  generatedAt: string;
  signals: Signal[];
  summary: { total: number; high: number; medium: number; low: number; topScore: number };
};

const ORDER: SignalKind[] = ['SHARED_IP', 'VIEW_FARMING', 'POINTS_VELOCITY', 'OFFERWALL_ABUSE', 'LOGIN_FAILURES'];

const TONE: Record<RiskLevel, 'red' | 'amber' | 'muted'> = {
  high: 'red',
  medium: 'amber',
  low: 'muted'
};

const HEAD =
  'sticky top-0 whitespace-nowrap bg-ink-850/95 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-gold-200/70';

function Stat({ label, value, tone = 'text-white' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="panel p-3">
      <p className="text-[11px] text-white/45">{label}</p>
      <p className={`heading mt-1 text-xl ${tone}`}>{value}</p>
    </div>
  );
}

export default function AdminFraudPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/fraud');

  const signals = data?.signals ?? [];
  const byKind = ORDER.map((kind) => ({ kind, rows: signals.filter((s) => s.kind === kind) })).filter(
    (g) => g.rows.length > 0
  );

  return (
    <div className="space-y-5">
      <AdminHeading
        title="مختبر الاحتيال"
        subtitle={
          data
            ? `إشارات محسوبة من سجلات حقيقية: الدخول آخر ${data.windowHours} ساعة، المشاهدات والعروض آخر ${data.viewWindowDays} أيام. آخر تحديث ${ago(data.generatedAt)}.`
            : 'إشارات محسوبة من سجلات الدخول والمشاهدات والنقاط والعروض.'
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="إجمالي الإشارات" value={data?.summary.total ?? 0} />
        <Stat label="خطر عالٍ" value={data?.summary.high ?? 0} tone="text-red-300" />
        <Stat label="يحتاج مراجعة" value={data?.summary.medium ?? 0} tone="text-amber-300" />
        <Stat label="ملاحظات" value={data?.summary.low ?? 0} tone="text-white/60" />
      </div>

      <State loading={loading} error={error} />

      {!loading && !error && signals.length === 0 ? (
        <div className="panel grid place-items-center gap-2 p-8 text-center">
          <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-full border border-gold-500/25 bg-gold-500/[0.06] text-gold-300">
            ◇
          </span>
          <p className="text-sm text-white/60">لا توجد إشارات فوق الحد الآن. القائمة تتحدّث مع كل فتح للصفحة.</p>
        </div>
      ) : null}

      {byKind.map((group) => (
        <div key={group.kind}>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-gold-300">
            {KIND_LABEL[group.kind]}
            <span className="text-[11px] font-normal text-white/35">{group.rows.length}</span>
          </h3>
          <Panel>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={HEAD}>الهدف</th>
                  <th className={HEAD}>التفصيل</th>
                  <th className={HEAD}>الدرجة</th>
                  <th className={HEAD}>الحالة</th>
                  <th className={HEAD} />
                </tr>
              </thead>
              <tbody>
                {group.rows.map((s) => (
                  <tr key={s.key} className="border-t border-white/5">
                    <td className="px-3 py-2.5 text-sm">
                      <span className="font-mono text-[12px]" dir="ltr">
                        {s.subject}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[12px] text-white/65">{s.detail}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full ${
                              s.level === 'high' ? 'bg-red-400' : s.level === 'medium' ? 'bg-amber-400' : 'bg-white/40'
                            }`}
                            style={{ width: `${s.score}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-white/45">{s.score}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <Badge tone={TONE[s.level]}>{LEVEL_LABEL[s.level]}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-left">
                      {s.href ? (
                        <Link href={s.href} className="text-[11px] text-gold-300 underline-offset-4 hover:underline">
                          فتح
                        </Link>
                      ) : (
                        <span className="text-[11px] text-white/25">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      ))}

      <p className="text-[11px] leading-relaxed text-gray-500">
        كل صف مبني على أحداث مسجّلة فعلاً: عناوين الشبكة محفوظة كتجزئة أو مقنّعة، ولا تُعرض عناوين خام. لا تُعدّل هذه
        الصفحة أي رصيد أو حساب؛ القرار يبقى للمشرف من صفحة المستخدم أو الأمان.
      </p>
    </div>
  );
}
