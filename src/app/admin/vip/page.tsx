'use client';

import Link from 'next/link';
import { useAdminData, AdminHeading, Panel, State } from '@/components/admin/AdminUI';
import { fmt } from '@/lib/client';

type Tier = {
  level: number;
  threshold: number;
  name: string;
  nameEn: string;
  multiplier: number;
  perks: { label: string; detail: string }[];
};

type Payload = { tiers: Tier[]; counts: { role: string; _count: { _all: number } }[] };

export default function AdminVip() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/vip');

  return (
    <div className="space-y-5">
      <AdminHeading
        title="عضوية VIP"
        subtitle="ستة مستويات — الأسماء والحدود والمضاعفات والمزايا كلها قابلة للتحكم"
        action={
          <Link href="/vip" className="btn-outline text-xs">
            عرض الصفحة العامة
          </Link>
        }
      />
      <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-gray-300">
        الترقية تُحسب من رصيد النقاط الفعلي فقط. لا يوجد أي وعد بأرباح مضمونة — المضاعف يطبَّق على النقاط المكتسبة من
        النشاط، وليس على نتائج الألعاب.
      </div>
      <State loading={loading} error={error} empty={!data?.tiers.length} />
      {data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.tiers.map((t) => (
            <div key={t.level} className="panel p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-black gold-text">{t.nameEn}</h3>
                <span className="rounded-full bg-gold-500/15 px-2 py-0.5 text-[11px] text-gold-300">×{t.multiplier}</span>
              </div>
              <p className="mt-1 text-xs text-gray-400">{t.name}</p>
              <p className="mt-2 text-xs text-gray-300">
                الحد: <span className="font-mono">{fmt(t.threshold)}</span> نقطة
              </p>
              <ul className="mt-2 space-y-1 text-[11px] text-gray-400">
                {t.perks.slice(0, 4).map((p) => (
                  <li key={p.label}>• {p.label}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      {data && data.counts.length > 0 ? (
        <Panel>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-right text-xs text-gray-400">
                <th className="px-3 py-2">الدور</th>
                <th className="px-3 py-2">عدد المستخدمين</th>
              </tr>
            </thead>
            <tbody>
              {data.counts.map((c) => (
                <tr key={c.role} className="border-t border-white/5">
                  <td className="px-3 py-2">{c.role}</td>
                  <td className="px-3 py-2 font-mono">{fmt(c._count._all)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </div>
  );
}
