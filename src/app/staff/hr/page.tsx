import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { canReviewPeople, departmentLabel } from '@/lib/staff/registry';
import { SEVERITY_LABEL, LEAVE_KIND_LABEL, LEAVE_STATUS_LABEL, TASK_STATUS_LABEL } from '@/lib/staff/hr';
import { EmptyState } from '@/components/v4/EmptyState';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * /staff/hr — the HR board.
 *
 * Everything on this page is read from the database and belongs to a module
 * that ships with it: the staff directory, the pending leave queue, recent
 * warnings, promotions in flight and reviews awaiting a share or an
 * acknowledgement. Actions happen on the module pages, so this page never
 * offers a button whose rule lives somewhere else.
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
  const [staff, pendingLeave, warnings, promotions, reviews, openTasks] = await Promise.all([
    prisma.staffMember
      .findMany({
        orderBy: [{ department: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          userId: true,
          department: true,
          title: true,
          active: true,
          user: { select: { username: true, profile: { select: { displayName: true } } } }
        }
      })
      .catch(() => []),
    prisma.staffLeaveRequest
      .findMany({
        where: { status: 'pending' },
        orderBy: { createdAt: 'asc' },
        take: 20,
        include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
      })
      .catch(() => []),
    prisma.staffWarning
      .findMany({
        where: { createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
      })
      .catch(() => []),
    prisma.staffPromotion
      .findMany({
        where: { status: { in: ['proposed', 'approved'] } },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
      })
      .catch(() => []),
    prisma.staffReview
      .findMany({
        where: { status: { in: ['draft', 'shared'] } },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
      })
      .catch(() => []),
    prisma.staffTask.count({ where: { status: { in: ['open', 'in_progress', 'blocked'] } } }).catch(() => 0)
  ]);

  const active = staff.filter((s) => s.active).length;
  const drafts = reviews.filter((r) => r.status === 'draft').length;

  return (
    <div className="space-y-5">
      <div className="v4-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { ar: 'موظفون نشطون', en: 'Active staff', value: active, href: '' },
          { ar: 'طلبات إجازة معلّقة', en: 'Leave pending', value: pendingLeave.length, href: '/staff/leave' },
          { ar: 'ترقيات قيد التنفيذ', en: 'Promotions in flight', value: promotions.length, href: '/staff/hr' },
          { ar: 'مهام مفتوحة', en: 'Open tasks', value: openTasks, href: '/staff/tasks' }
        ].map((s) =>
          s.href ? (
            <Link key={s.en} href={s.href} className="panel block p-4 transition hover:border-gold-500/40">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/55">{ar ? s.ar : s.en}</p>
              <p className="v4-num mt-2 text-2xl font-bold text-gold-100">{s.value}</p>
            </Link>
          ) : (
            <div key={s.en} className="panel p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/55">{ar ? s.ar : s.en}</p>
              <p className="v4-num mt-2 text-2xl font-bold text-gold-100">{s.value}</p>
            </div>
          )
        )}
      </div>

      <section className="panel p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="v4-eyebrow">{ar ? 'طلبات الإجازة المعلّقة' : 'Pending leave'}</p>
          <Link href="/staff/leave" className="text-[11.5px] text-gold-200/80 hover:text-gold-100">
            {ar ? 'فتح الطابور' : 'Open the queue'}
          </Link>
        </div>
        {pendingLeave.length === 0 ? (
          <p className="mt-2 text-[13px] text-jade-400">{ar ? 'لا طلبات معلّقة.' : 'Nothing pending.'}</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.05]">
            {pendingLeave.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-[12.5px] text-white/75">{l.user.profile?.displayName || l.user.username}</span>
                <span className="v4-num text-[11px] text-white/40" dir="ltr">
                  {LEAVE_KIND_LABEL[l.kind as keyof typeof LEAVE_KIND_LABEL]?.[ar ? 'ar' : 'en'] ?? l.kind} · {l.startDate} → {l.endDate}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="panel p-5">
          <p className="v4-eyebrow">{ar ? 'إنذارات آخر ٣٠ يوم' : 'Warnings, last 30 days'}</p>
          {warnings.length === 0 ? (
            <p className="mt-2 text-[13px] text-jade-400">{ar ? 'لا إنذارات.' : 'None.'}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {warnings.map((w) => (
                <li key={w.id} className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/staff/people/${w.userId}`} className="text-[12.5px] text-white/80 hover:text-gold-200">
                      {w.user.profile?.displayName || w.user.username}
                    </Link>
                    <span className="chip">{SEVERITY_LABEL[w.severity as keyof typeof SEVERITY_LABEL]?.[ar ? 'ar' : 'en'] ?? w.severity}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11.5px] text-white/45">{w.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-5">
          <p className="v4-eyebrow">{ar ? 'الترقيات' : 'Promotions'}</p>
          {promotions.length === 0 ? (
            <p className="mt-2 text-[13px] text-white/40">{ar ? 'لا ترقيات قيد التنفيذ.' : 'Nothing in flight.'}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {promotions.map((p) => (
                <li key={p.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/staff/people/${p.userId}`} className="text-[12.5px] text-white/80 hover:text-gold-200">
                      {p.user.profile?.displayName || p.user.username}
                    </Link>
                    <span className="chip">{p.status === 'approved' ? (ar ? 'معتمدة' : 'approved') : ar ? 'مقترحة' : 'proposed'}</span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-white/45">
                    {p.fromTitle} → {p.toTitle} · {departmentLabel(p.toDepartment, lang)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[10.5px] text-white/45">
            {ar
              ? 'التطبيق بيغيّر سجل الموظف ويفتح بندًا جديدًا في سجل العمل — في معاملة واحدة.'
              : 'Applying changes the staff record and opens a new work-history line, in one transaction.'}
          </p>
        </section>
      </div>

      <section className="panel p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="v4-eyebrow">{ar ? 'مراجعات الأداء' : 'Performance reviews'}</p>
          <span className="chip">
            {drafts} {ar ? 'مسودة' : 'draft'}
          </span>
        </div>
        {reviews.length === 0 ? (
          <p className="mt-2 text-[13px] text-white/55">
            {ar ? 'لا مراجعات مفتوحة. تُكتب من ملف الموظف.' : 'No open reviews. They are written from an employee profile.'}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {reviews.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <Link href={`/staff/people/${r.userId}`} className="text-[12.5px] text-white/80 hover:text-gold-200">
                  {r.user.profile?.displayName || r.user.username}
                </Link>
                <span className="flex items-center gap-2">
                  <span className="v4-num text-[11px] text-white/50" dir="ltr">
                    {r.periodStart} → {r.periodEnd}
                  </span>
                  <span className="chip">{r.status === 'draft' ? (ar ? 'مسودة' : 'draft') : ar ? 'مشتركة' : 'shared'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[10.5px] text-white/45">
          {ar
            ? 'المسودة تبقى للمراجع وحده حتى يشاركها من ملف الموظف؛ وقتها تظهر للموظف ويوصله تنبيه، والاطلاع من حقه وحده.'
            : 'A draft stays with its reviewer until shared from the employee profile; then the person sees it, is notified, and acknowledges it themselves.'}
        </p>
      </section>

      <section className="panel overflow-hidden">
        <div className="border-b border-white/[0.06] p-4">
          <p className="v4-eyebrow">{ar ? 'دليل الموظفين' : 'Staff directory'}</p>
        </div>
        {staff.length === 0 ? (
          <EmptyState compact title={ar ? 'لا يوجد سجل موظفين' : 'No staff records'} />
        ) : (
          <div className="staff-scroll overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-[0.18em] text-white/50">
                  <th scope="col" className="p-3 text-start font-bold">{ar ? 'الموظف' : 'Staff'}</th>
                  <th scope="col" className="p-3 text-start font-bold">{ar ? 'القسم' : 'Department'}</th>
                  <th scope="col" className="p-3 text-start font-bold">{ar ? 'المسمى' : 'Title'}</th>
                  <th scope="col" className="p-3 text-start font-bold">{ar ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.id} className="border-t border-white/[0.05]">
                    <td className="p-3">
                      <Link href={`/staff/people/${s.userId}`} className="text-[12.5px] text-white/80 hover:text-gold-200">
                        {s.user.profile?.displayName || s.user.username}
                      </Link>
                    </td>
                    <td className="p-3 text-[11.5px] text-white/50">{departmentLabel(s.department, lang)}</td>
                    <td className="p-3 text-[11.5px] text-white/50">{s.title || '—'}</td>
                    <td className="p-3">
                      <span className={s.active ? 'chip chip-gold' : 'chip'}>{s.active ? (ar ? 'نشط' : 'active') : ar ? 'موقوف' : 'inactive'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'مفاتيح الوصول' : 'Module links'}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/staff/leave" className="btn-outline staff-tap !py-1.5 text-xs">
            {ar ? 'الإجازات' : 'Leave'}
          </Link>
          <Link href="/staff/tasks" className="btn-outline staff-tap !py-1.5 text-xs">
            {ar ? 'المهام' : 'Tasks'}
          </Link>
          <Link href="/staff/chat" className="btn-outline staff-tap !py-1.5 text-xs">
            {ar ? 'الدردشة الداخلية' : 'Internal chat'}
          </Link>
          <Link href="/staff/supervisor" className="btn-outline staff-tap !py-1.5 text-xs">
            {ar ? 'لوحة الإشراف' : 'Supervisor board'}
          </Link>
        </div>
        <p className="mt-3 text-[10.5px] text-white/45">
          {ar
            ? 'الإنذارات والترقيات والمراجعات تُدار من هنا ومن ملف الموظف؛ الحالة النهائية دايمًا من قاعدة البيانات.'
            : 'Warnings, promotions and reviews are handled from here and the employee profile; the final state always comes from the database.'}
          {' '}
          {TASK_STATUS_LABEL.done[ar ? 'ar' : 'en']}
        </p>
      </section>
    </div>
  );
}
