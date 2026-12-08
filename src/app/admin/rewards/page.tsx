'use client';

import Link from 'next/link';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { ago, fmt } from '@/lib/client';

type Payload = {
  rules: Record<string, number>;
  points: { today: number; todayCount: number; week: number; weekCount: number };
  ads: { totalPoints: number; totalReward: number; totalClaims: number; todayPoints: number; todayClaims: number };
  coupons: { id: string; title: string; business: string; active: boolean; claims: number; maxClaims: number | null; endsAt: string | null }[];
  couponClaims: number;
  redemptions: { id: string; username: string; kind: string; credits: number; status: string; createdAt: string }[];
  recent: { id: string; username: string; amount: number; reason: string; createdAt: string }[];
};

const RULE_LABELS: Record<string, string> = {
  VIDEO_WATCHED: 'مشاهدة فيديو',
  SIGNUP_BONUS: 'مكافأة التسجيل',
  REFERRAL_JOIN: 'مكافأة انضمام بدعوة',
  DAILY_LOGIN: 'دخول يومي',
  VIDEO_PUBLISHED: 'نشر بوست',
  VIDEO_LIKE_RECEIVED: 'إعجاب على بوستك',
  COMMENT_RECEIVED: 'تعليق على بوستك',
  GAME_COMPLETED: 'إكمال لعبة',
  DAILY_CHALLENGE: 'التحدي اليومي',
  MAX_DAILY_GAME_POINTS: 'الحد اليومي للألعاب',
  MAX_DAILY_WATCH_POINTS: 'الحد اليومي للمشاهدة'
};

/** Reward management: what pays out, from which ledger, and how much has moved. */
export default function AdminRewardsPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/rewards');

  const rules = Object.entries(data?.rules ?? {});

  return (
    <div className="space-y-4">
      <AdminHeading
        title="إدارة المكافآت"
        subtitle="كل مكافأة في المنصة: قيمتها، ومصدرها، واللي اتصرف منها فعليًا"
        action={
          <div className="flex gap-2">
            <Link href="/admin/coupons" className="btn-outline text-xs">الكوبونات</Link>
            <Link href="/admin/offerwall" className="btn-outline text-xs">شبكات العروض</Link>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'نقاط اليوم', value: fmt(data?.points.today ?? 0), hint: `${fmt(data?.points.todayCount ?? 0)} حركة` },
          { label: 'نقاط آخر ٧ أيام', value: fmt(data?.points.week ?? 0), hint: `${fmt(data?.points.weekCount ?? 0)} حركة` },
          { label: 'مكافآت إعلانات اليوم', value: fmt(data?.ads.todayPoints ?? 0), hint: `${fmt(data?.ads.todayClaims ?? 0)} مشاهدة مكافأة` },
          { label: 'كوبونات نشطة', value: fmt((data?.coupons ?? []).filter((c) => c.active).length), hint: `${fmt(data?.couponClaims ?? 0)} استخدام` }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      <State loading={loading} error={error} empty={!loading && !error && rules.length === 0} />

      {rules.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">قيم المكافآت المعمول بها</h3>
            <table className="w-full border-collapse">
              <thead>
                <tr><Th>المكافأة</Th><Th>القيمة</Th></tr>
              </thead>
              <tbody>
                {rules.map(([key, value]) => (
                  <tr key={key} className="border-t border-white/[0.06]">
                    <Td>{RULE_LABELS[key] ?? key}</Td>
                    <Td className="text-gold-300" ><span dir="ltr">{fmt(value)}</span></Td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-white/40">القيم دي هي اللي السيرفر بيمنح بيها فعلًا، من `POINTS_RULES`.</p>
          </Panel>

          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">مكافآت الإعلانات (مُشاهدة مقابل نقاط)</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'إجمالي النقاط', value: fmt(data?.ads.totalPoints ?? 0) },
                { label: 'إجمالي المكافأة', value: fmt(data?.ads.totalReward ?? 0) },
                { label: 'عدد المشاهدات', value: fmt(data?.ads.totalClaims ?? 0) }
              ].map((b) => (
                <div key={b.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="text-[10px] text-white/40">{b.label}</p>
                  <p className="mt-0.5 text-lg font-bold text-white/85" dir="ltr">{b.value}</p>
                </div>
              ))}
            </div>
            <h3 className="mb-2 mt-4 text-sm font-semibold text-white/80">آخر استبدالات شبكات العروض</h3>
            {data?.redemptions.length === 0 ? (
              <p className="text-xs text-white/40">مفيش استبدالات لسه.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {data?.redemptions.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 border-t border-white/[0.06] py-1">
                    <span dir="ltr" className="text-white/70">@{r.username}</span>
                    <span className="text-white/50" dir="ltr">{fmt(r.credits)}</span>
                    <Badge tone={r.status === 'APPLIED' ? 'green' : 'amber'}>{r.status}</Badge>
                    <span className="text-[10px] text-white/35">{ago(r.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {data && data.coupons.length > 0 && (
        <Panel>
          <h3 className="mb-2 text-sm font-semibold text-white/80">الكوبونات</h3>
          <table className="w-full border-collapse">
            <thead>
              <tr><Th>الكوبون</Th><Th>الجهة</Th><Th>الاستخدامات</Th><Th>ينتهي</Th><Th>الحالة</Th></tr>
            </thead>
            <tbody>
              {data.coupons.map((c) => (
                <tr key={c.id} className="border-t border-white/[0.06]">
                  <Td>{c.title}</Td>
                  <Td className="text-white/60">{c.business}</Td>
                  <Td><span dir="ltr">{fmt(c.claims)}{c.maxClaims ? ` / ${fmt(c.maxClaims)}` : ''}</span></Td>
                  <Td className="text-xs text-white/50">{c.endsAt ? ago(c.endsAt) : '—'}</Td>
                  <Td><Badge tone={c.active ? 'green' : 'muted'}>{c.active ? 'نشط' : 'موقوف'}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-white/40">تعديل الكوبونات بيتم من صفحة الكوبونات، ودي نظرة مجمّعة.</p>
        </Panel>
      )}
    </div>
  );
}
