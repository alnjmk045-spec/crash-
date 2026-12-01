'use client';

import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { fmt, ago } from '@/lib/client';
import { flagOf, countryName, isCountryMismatch } from '@/lib/countries';

type AuditRow = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
  createdAt: string;
  actor: { username: string } | null;
};

type Device = {
  id: string;
  userAgent: string | null;
  ipHash: string | null;
  ipMasked: string | null;
  country: string | null;
  createdAt: string;
  lastSeenAt: string;
  user: { username: string; profile: { country: string | null } | null };
};

type Payload = {
  sessions: number;
  revoked: number;
  failedLogins: number;
  recentAudit: AuditRow[];
  devices: Device[];
};

const ACTION: Record<string, { label: string; tone: 'gold' | 'green' | 'red' | 'amber' | 'muted' }> = {
  LOGIN_FAILED: { label: 'محاولة دخول فاشلة', tone: 'red' },
  USER_BAN: { label: 'حظر مستخدم', tone: 'red' },
  SETTINGS_UPDATE: { label: 'تعديل إعدادات', tone: 'gold' },
  WALLET_ADJUST: { label: 'تعديل رصيد', tone: 'amber' }
};

function deviceLabel(ua: string | null): string {
  if (!ua) return 'جهاز غير معروف';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'متصفح';
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad|iOS/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return os ? `${browser} · ${os}` : browser;
}

export default function AdminSecurity() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/security');

  const stats = [
    { label: 'جلسات نشطة (7 أيام)', value: data?.sessions ?? 0, tone: 'green' as const },
    { label: 'جلسات ملغاة', value: data?.revoked ?? 0, tone: 'muted' as const },
    { label: 'محاولات دخول فاشلة (7 أيام)', value: data?.failedLogins ?? 0, tone: 'red' as const },
    { label: 'أجهزة مرتبطة', value: data?.devices.length ?? 0, tone: 'gold' as const }
  ];

  return (
    <div className="space-y-5">
      <AdminHeading title="الأمان والجلسات" subtitle="مراقبة الأجهزة، محاولات الدخول، وسجل التدقيق غير القابل للتعديل" />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="panel p-4">
            <p className="text-xs text-gray-400">{s.label}</p>
            <p className="heading mt-1 text-2xl">{fmt(s.value)}</p>
            <div className="mt-2">
              <Badge tone={s.tone}>{s.tone === 'red' ? 'يحتاج مراجعة' : 'طبيعي'}</Badge>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-bold text-gold-300">الأجهزة النشطة</h3>
        <State loading={loading} error={error} empty={!data?.devices.length} />
        {data && data.devices.length > 0 ? (
          <Panel>
            <table className="w-full">
              <thead>
                <tr>
                  <Th>المستخدم</Th>
                  <Th>الجهاز</Th>
                  <Th>الدولة (فعلي / مُعلن)</Th>
                  <Th>IP</Th>
                  <Th>أول ظهور</Th>
                  <Th>آخر نشاط</Th>
                </tr>
              </thead>
              <tbody>
                {data.devices.map((d) => (
                  <tr key={d.id} className="border-t border-white/5">
                    <Td>@{d.user.username}</Td>
                    <Td className="text-xs">{deviceLabel(d.userAgent)}</Td>
                    <Td className="text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm leading-none">{flagOf(d.country)}</span>
                        <span>{countryName(d.country)}</span>
                        {isCountryMismatch(d.user.profile?.country, d.country) ? (
                          <Badge tone="red">مخالف</Badge>
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-[10px] text-white/35">
                        مُعلن: {flagOf(d.user.profile?.country)} {countryName(d.user.profile?.country)}
                      </div>
                    </Td>
                    <Td className="text-[11px] text-gray-400">
                      <span className="font-mono" dir="ltr">{d.ipMasked ?? '—'}</span>
                    </Td>
                    <Td className="text-xs text-gray-500">{ago(d.createdAt)}</Td>
                    <Td className="text-xs text-gray-500">{ago(d.lastSeenAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        ) : null}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-bold text-gold-300">أحداث أمنية حديثة</h3>
        <State loading={loading} error={error} empty={!data?.recentAudit.length} />
        {data && data.recentAudit.length > 0 ? (
          <Panel>
            <table className="w-full">
              <thead>
                <tr>
                  <Th>الحدث</Th>
                  <Th>الفاعل</Th>
                  <Th>الهدف</Th>
                  <Th>الوقت</Th>
                </tr>
              </thead>
              <tbody>
                {data.recentAudit.map((a) => {
                  const meta = ACTION[a.action] ?? { label: a.action, tone: 'muted' as const };
                  return (
                    <tr key={a.id} className="border-t border-white/5">
                      <Td>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </Td>
                      <Td className="text-xs">{a.actor ? `@${a.actor.username}` : 'نظام'}</Td>
                      <Td className="text-[11px] text-gray-500">
                        {a.targetType ? `${a.targetType}:${(a.targetId ?? '').slice(0, 10)}` : '—'}
                      </Td>
                      <Td className="text-xs text-gray-500">{ago(a.createdAt)}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        ) : null}
      </div>

      <p className="text-[11px] leading-relaxed text-gray-500">
        تُخزَّن الجلسات كتجزئة (hash) فقط، ولا يُحفظ رمز الجلسة الخام. سجل التدقيق للقراءة فقط ولا يمكن حذفه أو تعديله
        من الواجهة.
      </p>
    </div>
  );
}
