'use client';

import Link from 'next/link';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { ago, fmt } from '@/lib/client';

type Payload = {
  providers: { id: string; slug: string; name: string; adapter: string; status: string; demoOnly: boolean; lastSyncAt: string | null; games: number; calls: number }[];
  logs: { id: string; provider: string; level: string; action: string; message: string; createdAt: string }[];
  limits: { key: string; count: number; expiresAt: string }[];
  totals: { providers: number; games: number; activeLimits: number; errors24h: number };
};

/**
 * API management: the integrations this platform calls, how often, and what is
 * failing. Read-only — provider state changes on the providers page where the
 * sync is audited.
 */
export default function AdminApiPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/api');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="إدارة الـ API"
        subtitle="مزوّدو الألعاب، نداءاتهم، وأخطاء آخر 24 ساعة، وحدود المعدّل الشغالة دلوقتي"
        action={<Link href="/admin/providers" className="btn-outline text-xs">إدارة المزوّدين</Link>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'مزوّدون', value: fmt(data?.totals.providers ?? 0), hint: 'مسجّلين في قاعدة البيانات' },
          { label: 'ألعاب من المزوّدين', value: fmt(data?.totals.games ?? 0), hint: 'متزامنة' },
          { label: 'حدود معدّل نشطة', value: fmt(data?.totals.activeLimits ?? 0), hint: 'في النافذة الحالية' },
          { label: 'أخطاء 24 ساعة', value: fmt(data?.totals.errors24h ?? 0), hint: 'من سجل المزوّدين' }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      <State loading={loading} error={error} empty={!loading && !error && !data?.providers.length} />

      {data && data.providers.length > 0 && (
        <Panel>
          <h3 className="mb-2 text-sm font-semibold text-white/80">المزوّدون</h3>
          <table className="w-full border-collapse">
            <thead>
              <tr><Th>المزوّد</Th><Th>المحوّل</Th><Th>الحالة</Th><Th>ألعاب</Th><Th>نداءات</Th><Th>آخر مزامنة</Th></tr>
            </thead>
            <tbody>
              {data.providers.map((p) => (
                <tr key={p.id} className="border-t border-white/[0.06]">
                  <Td>
                    <span className="font-medium">{p.name}</span>
                    <span className="ms-2 text-[11px] text-white/40" dir="ltr">{p.slug}</span>
                  </Td>
                  <Td className="text-xs text-white/60" ><span dir="ltr">{p.adapter}</span></Td>
                  <Td>
                    <div className="flex gap-1">
                      <Badge tone={p.status === 'ACTIVE' ? 'green' : p.status === 'DISABLED' ? 'muted' : 'amber'}>{p.status}</Badge>
                      {p.demoOnly && <Badge tone="muted">تجريبي</Badge>}
                    </div>
                  </Td>
                  <Td>{fmt(p.games)}</Td>
                  <Td>{fmt(p.calls)}</Td>
                  <Td className="text-xs text-white/50">{p.lastSyncAt ? ago(p.lastSyncAt) : '—'}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">آخر نداءات المزوّدين</h3>
            {data.logs.length === 0 ? (
              <p className="py-4 text-center text-xs text-white/40">مفيش نداءات مسجّلة.</p>
            ) : (
              <ul className="space-y-1 text-[11px]">
                {data.logs.map((l) => (
                  <li key={l.id} className="flex items-start justify-between gap-2 border-t border-white/[0.06] py-1.5">
                    <div className="min-w-0">
                      <p className="text-white/70"><span dir="ltr">{l.provider} · {l.action}</span></p>
                      <p className="truncate text-white/40">{l.message}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge tone={l.level === 'error' ? 'red' : 'muted'}>{l.level}</Badge>
                      <span className="text-white/30">{ago(l.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">حدود المعدّل النشطة</h3>
            {data.limits.length === 0 ? (
              <p className="py-4 text-center text-xs text-white/40">مفيش حدود نشطة دلوقتي.</p>
            ) : (
              <table className="w-full border-collapse">
                <thead><tr><Th>المفتاح</Th><Th>العدّاد</Th><Th>ينتهي</Th></tr></thead>
                <tbody>
                  {data.limits.map((l) => (
                    <tr key={l.key} className="border-t border-white/[0.06]">
                      <Td><span className="text-[11px] text-white/60" dir="ltr">{l.key}</span></Td>
                      <Td>{fmt(l.count)}</Td>
                      <Td className="text-xs text-white/50">{ago(l.expiresAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mt-2 text-[11px] text-white/40">المفاتيح دي عدّادات داخلية للسيرفر، مش مفاتيح دخول ومفيش أي سر معروض هنا.</p>
          </Panel>
        </div>
      )}
    </div>
  );
}
