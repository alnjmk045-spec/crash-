'use client';

import Link from 'next/link';
import { Ratio } from '@/components/Ratio';
import { useMemo, useState } from 'react';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';

type Staff = {
  userId: string;
  username: string;
  department: string;
  title: string | null;
  permissions: string[];
  active: boolean;
};

type RolesData = {
  staff: Staff[];
  catalogue: { key: string; label: string }[];
  departments: { key: string; label: string; permissions: string[] }[];
  roleCounts: { role: string; count: number }[];
};

/**
 * Permission center (directive section 6, item 4).
 *
 * The catalogue is code, not data: PERMISSIONS in src/lib/rbac.ts. This page
 * shows, for every permission, which departments grant it and how many staff
 * hold it right now, so a wrong grant is visible before it is used. Editing
 * happens on the roles page through the same audited endpoint.
 */
export default function AdminPermissionsPage() {
  const { data, loading, error } = useAdminData<RolesData>('/api/admin/consoles/roles');
  const [q, setQ] = useState('');

  const rows = useMemo(() => {
    const catalogue = data?.catalogue ?? [];
    const departments = data?.departments ?? [];
    const staff = data?.staff ?? [];
    const needle = q.trim().toLowerCase();
    return catalogue
      .map((perm) => {
        const holders = staff.filter((s) => s.permissions.includes(perm.key)).length;
        const activeHolders = staff.filter((s) => s.active && s.permissions.includes(perm.key)).length;
        const grantedBy = departments.filter((d) => d.permissions.includes(perm.key)).map((d) => d.key);
        return { ...perm, holders, activeHolders, grantedBy };
      })
      .filter((r) => !needle || r.key.toLowerCase().includes(needle) || r.label.toLowerCase().includes(needle));
  }, [data, q]);

  const staffCount = data?.staff.length ?? 0;
  const activeStaff = (data?.staff ?? []).filter((s) => s.active).length;
  const departments = data?.departments ?? [];
  const unheld = rows.filter((r) => r.holders === 0).length;

  return (
    <div className="space-y-4">
      <AdminHeading
        title="مركز الصلاحيات"
        subtitle="كل صلاحية في النظام: مين بيمنحها ومين شايلها فعليًا"
        action={
          <Link href="/admin/roles" className="btn btn-gold h-9 px-3 text-xs">
            تعديل الأدوار والصلاحيات
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'صلاحيات معرّفة', value: data?.catalogue.length ?? 0, hint: 'من كتالوج الكود' },
          { label: 'موظفون', value: staffCount, hint: `${activeStaff} نشط` },
          { label: 'أقسام', value: departments.length, hint: 'كل قسم بيمنح مجموعة' },
          { label: 'صلاحيات مش مع حد', value: unheld, hint: 'مفيش موظف شايلها دلوقتي' }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      <State loading={loading} error={error} empty={!loading && !error && rows.length === 0} />

      {!loading && !error && rows.length > 0 && (
        <Panel>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input
              className="input h-10 min-w-[220px] flex-1 text-sm"
              type="search"
              placeholder="ابحث بالاسم أو المفتاح…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="بحث في الصلاحيات"
            />
            <span className="text-[11px] text-white/40">{rows.length} صلاحية</span>
          </div>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky top-0 bg-ink-850/95 px-3 py-2 text-right text-[11px] uppercase tracking-wide text-gold-200/70">الصلاحية</th>
                <th className="sticky top-0 bg-ink-850/95 px-3 py-2 text-right text-[11px] uppercase tracking-wide text-gold-200/70">المفتاح</th>
                <th className="sticky top-0 bg-ink-850/95 px-3 py-2 text-right text-[11px] uppercase tracking-wide text-gold-200/70">شايلينها</th>
                {departments.map((d) => (
                  <th key={d.key} className="sticky top-0 bg-ink-850/95 px-2 py-2 text-center text-[10px] font-medium text-white/50" title={d.label}>
                    {d.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t border-white/[0.06]">
                  <td className="px-3 py-2">{r.label}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-white/40" dir="ltr">{r.key}</td>
                  <td className="px-3 py-2">
                    {r.holders === 0 ? (
                      <Badge tone="amber">لا أحد</Badge>
                    ) : (
                      <span dir="ltr" className="text-xs text-white/70">
                        <Ratio a={r.activeHolders} b={r.holders} />
                      </span>
                    )}
                  </td>
                  {departments.map((d) => (
                    <td key={d.key} className="px-2 py-2 text-center">
                      {r.grantedBy.includes(d.key) ? (
                        <span className="text-emerald-400" aria-label="ممنوحة">●</span>
                      ) : (
                        <span className="text-white/10" aria-hidden="true">·</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] leading-relaxed text-white/40">
            الرقم جانب «شايلينها» هو النشطين من إجمالي اللي شايلين الصلاحية. المالك (ROOT) بيملك كل الصلاحيات دايمًا ومش محسوب هنا.
            التعديل بيتم من صفحة الأدوار، وكل تغيير بيتسجل في سجل العمليات باسم اللي عمله.
          </p>
        </Panel>
      )}
    </div>
  );
}
