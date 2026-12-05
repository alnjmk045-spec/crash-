import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { canViewDepartmentBoard, departmentLabel, isStaffDepartment, STAFF_DEPARTMENTS } from '@/lib/staff/registry';
import { cairoDateKey } from '@/lib/staff-daily';
import { isOnlineAt } from '@/lib/shift';
import { EmptyState } from '@/components/v4/EmptyState';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * /staff/departments/[key] — one department's board.
 *
 * The access rule is re-applied here on the server with the same function the
 * index used, so a board cannot be reached by typing its URL. A refused visit
 * renders an explicit refusal, not an empty board, so nobody mistakes a denial
 * for "no data".
 */
export default async function DepartmentBoard({ params }: { params: { key: string } }) {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const key = decodeURIComponent(params.key);

  if (!isStaffDepartment(key)) {
    return (
      <EmptyState
        title={ar ? 'القسم غير موجود' : 'No such department'}
        description={ar ? 'الأقسام المتاحة معروضة في صفحة الأقسام.' : 'The departments that exist are listed on the departments page.'}
        action={
          <Link href="/staff/departments" className="btn-outline">
            {ar ? 'كل الأقسام' : 'All departments'}
          </Link>
        }
      />
    );
  }

  if (!canViewDepartmentBoard(ctx.actor, key)) {
    return (
      <EmptyState
        title={ar ? 'اللوحة دي مش من صلاحيتك' : 'This board is not yours'}
        description={
          ar
            ? `لوحة ${departmentLabel(key, lang)} متاحة لأعضاء القسم والصلاحيات الرقابية فقط. الطلب بيتحقق على السيرفر مش في الواجهة.`
            : `The ${departmentLabel(key, lang)} board is limited to its members and oversight roles. Access is checked on the server, not in the page.`
        }
        action={
          <Link href="/staff/departments" className="btn-outline">
            {ar ? 'رجوع للأقسام' : 'Back to departments'}
          </Link>
        }
      />
    );
  }

  const today = cairoDateKey();
  const meta = STAFF_DEPARTMENTS.find((d) => d.key === key)!;

  const [members, reports] = await Promise.all([
    prisma.staffMember
      .findMany({
        where: { department: key, active: true },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          userId: true,
          title: true,
          user: { select: { username: true, lastActiveAt: true, profile: { select: { displayName: true, avatarUrl: true } } } }
        }
      })
      .catch(() => []),
    prisma.staffReport
      .findMany({
        where: { department: key, dateKey: today },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          summary: true,
          issues: true,
          needs: true,
          createdAt: true,
          author: { select: { username: true, profile: { select: { displayName: true } } } }
        }
      })
      .catch(() => [])
  ]);

  // Attendance rows carry only a userId, so the department filter is applied
  // against the member list we just read rather than through a relation.
  const attendance = members.length
    ? await prisma.staffAttendance
        .findMany({
          where: { dateKey: today, userId: { in: members.map((m) => m.userId) } },
          orderBy: { checkInAt: 'asc' },
          select: { id: true, userId: true, checkInAt: true, checkOutAt: true }
        })
        .catch(() => [])
    : [];

  const onlineCount = members.filter((m) => isOnlineAt(m.user.lastActiveAt)).length;
  const attendedIds = new Set(attendance.map((a) => a.userId));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 place-items-center rounded-xl border border-gold-500/35 bg-gold-500/10 text-[11px] font-extrabold tracking-[0.14em] text-gold-200"
          >
            {meta.mark}
          </span>
          <div>
            <p className="v4-eyebrow">{ar ? 'لوحة القسم' : 'Department board'}</p>
            <h2 className="heading mt-1 text-xl">{ar ? meta.ar : meta.en}</h2>
          </div>
        </div>
        <Link href="/staff/departments" className="btn-ghost">
          {ar ? 'كل الأقسام' : 'All departments'}
        </Link>
      </div>

      <div className="v4-stagger grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { ar: 'أعضاء نشطون', en: 'Active staff', value: members.length },
          { ar: 'متصل الآن', en: 'Online now', value: onlineCount },
          { ar: 'سجّلوا حضورهم', en: 'Checked in', value: attendedIds.size }
        ].map((s) => (
          <div key={s.en} className="panel p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/55">{ar ? s.ar : s.en}</p>
            <p className="v4-num mt-2 text-2xl font-bold text-gold-100">{s.value}</p>
          </div>
        ))}
      </div>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'الأعضاء' : 'Members'}</p>
        {members.length === 0 ? (
          <EmptyState compact title={ar ? 'لا أحد في هذا القسم بعد' : 'Nobody in this department yet'} />
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.05]">
            {members.map((m) => {
              const online = isOnlineAt(m.user.lastActiveAt);
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] text-white/80">{m.user.profile?.displayName || m.user.username}</p>
                    <p className="truncate text-[11px] text-white/55">{m.title || '—'}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {attendedIds.has(m.userId) ? <span className="chip">{ar ? 'حاضر' : 'in'}</span> : null}
                    <span className={online ? 'text-[11px] font-bold text-jade-400' : 'text-[11px] text-white/45'}>
                      {online ? (ar ? 'متصل' : 'online') : ar ? 'غير متصل' : 'offline'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'تقارير اليوم' : 'Today’s reports'}</p>
        {reports.length === 0 ? (
          <EmptyState compact title={ar ? 'لا تقارير للقسم اليوم' : 'No reports from this department today'} />
        ) : (
          <ul className="mt-3 space-y-3">
            {reports.map((r) => (
              <li key={r.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-[12px] text-white/60">{r.author.profile?.displayName || r.author.username}</p>
                <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-white/75">{r.summary}</p>
                {r.issues ? <p className="mt-2 text-[11.5px] text-amber-200/70">{ar ? 'مشكلات: ' : 'Issues: '}{r.issues}</p> : null}
                {r.needs ? <p className="mt-1 text-[11.5px] text-sky-200/70">{ar ? 'مطلوب: ' : 'Needs: '}{r.needs}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
