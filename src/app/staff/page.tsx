import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { cairoDateKey } from '@/lib/staff-daily';
import { isInShift, shiftSummaryAr, isOnlineAt, ONLINE_WINDOW_MIN } from '@/lib/shift';
import { departmentLabel, canReadWholeRoster } from '@/lib/staff/registry';
import { EmptyState } from '@/components/v4/EmptyState';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * Staff dashboard ("my desk").
 *
 * Every number here is read from the database for this person: their attendance
 * today, their shift window, whether today's report exists, their rating
 * average, and the live headcount of their department. Nothing is estimated and
 * nothing is invented; when a value does not exist the tile says so.
 */
export default async function StaffDashboard() {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const today = cairoDateKey();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [attendance, shift, report, ratings, roster] = await Promise.all([
    prisma.staffAttendance.findUnique({ where: { userId_dateKey: { userId: ctx.user.id, dateKey: today } } }).catch(() => null),
    prisma.staffShift.findUnique({ where: { userId: ctx.user.id } }).catch(() => null),
    prisma.staffReport.findUnique({ where: { authorId_dateKey: { authorId: ctx.user.id, dateKey: today } } }).catch(() => null),
    prisma.staffRating
      .findMany({ where: { staffId: ctx.user.id, createdAt: { gte: since } }, select: { rating: true } })
      .catch(() => [] as { rating: number }[]),
    ctx.actor.department
      ? prisma.staffMember
          .findMany({
            where: { department: ctx.actor.department, active: true },
            select: { userId: true, title: true, user: { select: { lastActiveAt: true } } }
          })
          .catch(() => [])
      : Promise.resolve([])
  ]);

  const ratingCount = ratings.length;
  const ratingAvg = ratingCount ? ratings.reduce((a, r) => a + r.rating, 0) / ratingCount : null;
  const onlineNow = roster.filter((r) => isOnlineAt(r.user.lastActiveAt)).length;
  const withinShift = isInShift(shift);
  const canSeeRoster = canReadWholeRoster(ctx.actor);

  const tiles = [
    {
      labelAr: 'حضور اليوم',
      labelEn: 'Today',
      value: attendance ? (attendance.checkOutAt ? (ar ? 'انتهى' : 'Done') : ar ? 'مسجّل' : 'Checked in') : ar ? 'لم يُسجّل' : 'Not yet',
      hint: attendance
        ? `${new Date(attendance.checkInAt).toLocaleTimeString(ar ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}${
            attendance.checkOutAt
              ? ` → ${new Date(attendance.checkOutAt).toLocaleTimeString(ar ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}`
              : ''
          }`
        : ar
          ? 'افتح صفحة الحضور لتسجيله'
          : 'Open Attendance to check in',
      href: '/staff/attendance'
    },
    {
      labelAr: 'وردية العمل',
      labelEn: 'Shift',
      value: shift?.active ? (withinShift ? (ar ? 'داخل الوردية' : 'On shift') : ar ? 'خارج الوردية' : 'Off shift') : ar ? 'غير محددة' : 'Not set',
      hint: shiftSummaryAr(shift),
      href: '/staff/schedule'
    },
    {
      labelAr: 'التقرير اليومي',
      labelEn: 'Daily report',
      value: report ? (ar ? 'مُسلّم' : 'Submitted') : ar ? 'مطلوب' : 'Due',
      hint: report
        ? new Date(report.createdAt).toLocaleTimeString(ar ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
        : ar
          ? 'لا يوجد تقرير لليوم'
          : 'No report for today',
      href: '/staff/reports'
    },
    {
      labelAr: 'تقييم العملاء',
      labelEn: 'Customer rating',
      value: ratingAvg === null ? (ar ? 'لا يوجد' : 'None') : ratingAvg.toFixed(1),
      hint:
        ratingCount === 0
          ? ar
            ? 'لا تقييمات في ٣٠ يومًا'
            : 'No ratings in 30 days'
          : ar
            ? `${ratingCount} تقييم في ٣٠ يومًا`
            : `${ratingCount} ratings in 30 days`,
      href: '/staff/supervisor'
    }
  ];

  return (
    <div className="space-y-5">
      <div className="v4-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => {
          const body = (
            <>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-white/35">
                {ar ? tile.labelAr : tile.labelEn}
              </p>
              <p className="v4-num mt-2 text-xl font-bold text-gold-100">{tile.value}</p>
              <p className="mt-1 line-clamp-2 text-[11px] text-white/40">{tile.hint}</p>
            </>
          );
          const className = 'panel block p-4 transition hover:border-gold-500/40';
          return tile.href ? (
            <Link key={tile.labelEn} href={tile.href} className={className}>
              {body}
            </Link>
          ) : (
            <div key={tile.labelEn} className={className}>
              {body}
            </div>
          );
        })}
      </div>

      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="v4-eyebrow">{ar ? 'قسمي' : 'My department'}</p>
            <h2 className="heading mt-2 text-lg">{departmentLabel(ctx.actor.department, lang)}</h2>
          </div>
          <div className="flex gap-2">
            <span className="chip">
              {roster.length} {ar ? 'موظف' : 'staff'}
            </span>
            <span className="chip-gold chip">
              <span className="v4-live" aria-hidden="true" />
              {onlineNow} {ar ? 'متصل الآن' : 'online now'}
            </span>
          </div>
        </div>

        {roster.length === 0 ? (
          <EmptyState
            compact
            title={ar ? 'لا يوجد أعضاء في هذا القسم بعد' : 'No one in this department yet'}
            description={
              ar
                ? 'عندما يضيف المسؤول موظفين إلى هذا القسم سيظهرون هنا.'
                : 'Once an administrator adds staff to this department they will appear here.'
            }
          />
        ) : (
          <ul className="mt-4 divide-y divide-white/[0.06]">
            {roster.slice(0, 8).map((member) => (
              <li key={member.userId} className="flex items-center justify-between py-2.5">
                <span className="text-[13px] text-white/70">{member.title || departmentLabel(ctx.actor.department, lang)}</span>
                <span className={member.user.lastActiveAt && isOnlineAt(member.user.lastActiveAt) ? 'text-[11px] font-bold text-jade-400' : 'text-[11px] text-white/30'}>
                  {member.user.lastActiveAt && isOnlineAt(member.user.lastActiveAt)
                    ? ar
                      ? 'متصل'
                      : 'online'
                    : ar
                      ? 'غير متصل'
                      : 'offline'}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[10.5px] text-white/25">
          {ar
            ? `«متصل» تعني نشاطًا داخل آخر ${ONLINE_WINDOW_MIN} دقائق.`
            : `"Online" means activity within the last ${ONLINE_WINDOW_MIN} minutes.`}
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/staff/attendance" className="panel flex items-center justify-between p-4 transition hover:border-gold-500/40">
          <span className="text-sm font-semibold text-white/85">{ar ? 'تسجيل الحضور' : 'Check in / out'}</span>
          <span className="text-gold-300">→</span>
        </Link>
        <Link href="/staff/reports" className="panel flex items-center justify-between p-4 transition hover:border-gold-500/40">
          <span className="text-sm font-semibold text-white/85">{ar ? 'كتابة التقرير اليومي' : 'Write today’s report'}</span>
          <span className="text-gold-300">→</span>
        </Link>
        {canSeeRoster ? (
          <Link href="/staff/supervisor" className="panel flex items-center justify-between p-4 transition hover:border-gold-500/40">
            <span className="text-sm font-semibold text-white/85">{ar ? 'لوحة الإشراف' : 'Supervisor board'}</span>
            <span className="text-gold-300">→</span>
          </Link>
        ) : null}
        <Link href="/staff/departments" className="panel flex items-center justify-between p-4 transition hover:border-gold-500/40">
          <span className="text-sm font-semibold text-white/85">{ar ? 'أقسام العمل' : 'Department boards'}</span>
          <span className="text-gold-300">→</span>
        </Link>
      </div>
    </div>
  );
}
