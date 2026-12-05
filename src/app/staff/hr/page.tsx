import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { canReviewPeople, departmentLabel } from '@/lib/staff/registry';
import { EmptyState } from '@/components/v4/EmptyState';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * /staff/hr — the HR board.
 *
 * Stage 1 shows what the database already holds: the staff directory, each
 * person's department and status, their 30-day rating average and their
 * attendance count. The people-process modules (leave, warnings, promotions,
 * reviews) need their own tables, so they are named here as not-yet-shipped
 * instead of being faked with sample rows.
 */
export default async function HrBoard() {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  if (!canReviewPeople(ctx.actor)) {
    return (
      <EmptyState
        title={ar ? 'لوحة الموارد البشرية مش من صلاحيتك' : 'The HR board is not yours'}
        description={
          ar
            ? 'اللوحة متاحة للموارد البشرية وإدارة النظام ومن يحمل صلاحية إدارة الموظفين. التحقق على السيرفر.'
            : 'This board is for HR, system administration and staff-management roles. The check runs on the server.'
        }
        action={
          <Link href="/staff" className="btn-outline">
            {ar ? 'رجوع للوحتي' : 'Back to my desk'}
          </Link>
        }
      />
    );
  }

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [staff, ratings, attendance] = await Promise.all([
    prisma.staffMember
      .findMany({
        orderBy: [{ department: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          userId: true,
          department: true,
          title: true,
          active: true,
          createdAt: true,
          user: { select: { username: true, createdAt: true, profile: { select: { displayName: true } } } }
        }
      })
      .catch(() => []),
    prisma.staffRating
      .groupBy({ by: ['staffId'], where: { createdAt: { gte: since } }, _avg: { rating: true }, _count: { _all: true } })
      .catch(() => [] as { staffId: string; _avg: { rating: number | null }; _count: { _all: number } }[]),
    prisma.staffAttendance
      .groupBy({ by: ['userId'], where: { checkInAt: { gte: since } }, _count: { _all: true } })
      .catch(() => [] as { userId: string; _count: { _all: number } }[])
  ]);

  const ratingByUser = new Map(ratings.map((r) => [r.staffId, r]));
  const attendanceByUser = new Map(attendance.map((a) => [a.userId, a._count._all]));
  const active = staff.filter((s) => s.active).length;

  return (
    <div className="space-y-5">
      <div className="v4-stagger grid grid-cols-3 gap-3">
        {[
          { ar: 'كل الموظفين', en: 'Staff records', value: staff.length },
          { ar: 'نشطون', en: 'Active', value: active },
          { ar: 'موقوفون', en: 'Inactive', value: staff.length - active }
        ].map((s) => (
          <div key={s.en} className="panel p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/35">{ar ? s.ar : s.en}</p>
            <p className="v4-num mt-2 text-2xl font-bold text-gold-100">{s.value}</p>
          </div>
        ))}
      </div>

      <section className="panel overflow-hidden">
        <div className="border-b border-white/[0.06] p-4">
          <p className="v4-eyebrow">{ar ? 'دليل الموظفين' : 'Staff directory'}</p>
        </div>
        {staff.length === 0 ? (
          <EmptyState compact title={ar ? 'لا يوجد سجل موظفين' : 'No staff records'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-[0.18em] text-white/30">
                  <th className="p-3 text-start font-bold">{ar ? 'الموظف' : 'Staff'}</th>
                  <th className="p-3 text-start font-bold">{ar ? 'القسم' : 'Department'}</th>
                  <th className="p-3 text-start font-bold">{ar ? 'المسمى' : 'Title'}</th>
                  <th className="p-3 text-start font-bold">{ar ? 'الحالة' : 'Status'}</th>
                  <th className="p-3 text-start font-bold">{ar ? 'تقييم ٣٠ يوم' : 'Rating 30d'}</th>
                  <th className="p-3 text-start font-bold">{ar ? 'حضور ٣٠ يوم' : 'Days 30d'}</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((s) => {
                  const r = ratingByUser.get(s.userId);
                  return (
                    <tr key={s.id} className="border-t border-white/[0.05]">
                      <td className="p-3">
                        <Link href={`/staff/departments/${s.department}`} className="text-[12.5px] text-white/80 hover:text-gold-200">
                          {s.user.profile?.displayName || s.user.username}
                        </Link>
                      </td>
                      <td className="p-3 text-[11.5px] text-white/50">{departmentLabel(s.department, lang)}</td>
                      <td className="p-3 text-[11.5px] text-white/50">{s.title || '—'}</td>
                      <td className="p-3">
                        <span className={s.active ? 'chip chip-gold' : 'chip'}>{s.active ? (ar ? 'نشط' : 'active') : ar ? 'موقوف' : 'inactive'}</span>
                      </td>
                      <td className="v4-num p-3 text-[11.5px] text-white/55" dir="ltr">
                        {r && r._count._all > 0 ? `${(r._avg.rating ?? 0).toFixed(1)} (${r._count._all})` : '—'}
                      </td>
                      <td className="v4-num p-3 text-[11.5px] text-white/55">{attendanceByUser.get(s.userId) ?? 0}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'المرحلة الجاية' : 'Next stage'}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-white/60">
          {ar
            ? 'طلبات الإجازة، الإنذارات، الترقيات، ومراجعات الأداء محتاجة جداول خاصة بها. هتنزل في المرحلة الثانية مع migration إضافي وملف rollback، مش ببيانات وهمية.'
            : 'Leave requests, warnings, promotions and performance reviews need their own tables. They land in stage two with an additive migration and an executable rollback, not with sample rows.'}
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {[
            { ar: 'طلبات الإجازة', en: 'Leave requests' },
            { ar: 'الإنذارات', en: 'Warnings' },
            { ar: 'الترقيات', en: 'Promotions' },
            { ar: 'مراجعات الأداء', en: 'Performance reviews' },
            { ar: 'سجل العمل', en: 'Work history' },
            { ar: 'الدردشة الداخلية', en: 'Internal chat' }
          ].map((m) => (
            <li key={m.en} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
              <span className="text-[12.5px] text-white/70">{ar ? m.ar : m.en}</span>
              <span className="chip">{ar ? 'المرحلة ٢' : 'stage 2'}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
