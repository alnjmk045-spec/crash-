import './staff.css';
import { cookies } from 'next/headers';
import { requireStaffContext } from '@/lib/staff/guard';
import { departmentLabel, staffNav } from '@/lib/staff/registry';
import { StaffNav } from '@/components/staff/StaffNav';
import { unreadCount } from '@/lib/staff/notify';
import Link from 'next/link';
import type { Lang } from '@/lib/i18n';

/**
 * /staff — the staff workspace shell.
 *
 * The gate runs here, before any child page renders, so a person without a
 * staff row (or with a deactivated one) never sees the inside of the workspace.
 * Each child page re-checks the specific permission it needs; this layout only
 * establishes that the visitor is staff at all.
 */
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const nav = staffNav(ctx.actor);
  const unread = await unreadCount(ctx.user.id).catch(() => 0);
  const department = departmentLabel(ctx.actor.department, lang);
  const ar = lang === 'ar';

  return (
    <div className="container-fx staff-shell py-6">
      <header className="fx-page-hero fx-page-hero-compact fx-rise mb-4">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="fx-kicker">{ar ? 'مساحة عمل الموظفين' : 'Staff workspace'}</p>
            <h1 className="fx-title mt-2 text-2xl sm:text-4xl">
              {ar ? 'أهلًا' : 'Welcome'}, {ctx.displayName}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="chip-gold chip">{department}</span>
              {ctx.staff?.title ? <span className="chip">{ctx.staff.title}</span> : null}
              {ctx.actor.isRoot ? <span className="chip">{ar ? 'صلاحية كاملة' : 'Full access'}</span> : null}
              <Link href="/staff/notifications" className="chip chip-gold">
                {ar ? 'تنبيهات' : 'Notices'}
                {unread > 0 ? <span className="v4-num ms-1">{unread}</span> : null}
              </Link>
            </div>
          </div>
        </div>
      </header>

      <StaffNav items={nav} lang={lang} />

      <div className="mt-5">{children}</div>
    </div>
  );
}
