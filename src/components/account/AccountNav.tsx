import Link from 'next/link';
import { t, type Lang } from '@/lib/account-settings';

const LINKS = [
  { href: '/account', key: 'hub', ar: 'نظرة عامة', en: 'Overview' },
  { href: '/account/profile', key: 'profile', ar: 'الملف الشخصي', en: 'Profile' },
  { href: '/account/security', key: 'security', ar: 'الأمان', en: 'Security' },
  { href: '/account/privacy', key: 'privacy', ar: 'الخصوصية', en: 'Privacy' },
  { href: '/account/notifications', key: 'notifications', ar: 'الإشعارات', en: 'Notifications' },
  { href: '/account/language', key: 'language', ar: 'اللغة', en: 'Language' },
  { href: '/account/timezone', key: 'timezone', ar: 'المنطقة الزمنية', en: 'Time zone' },
  { href: '/account/display', key: 'display', ar: 'العرض', en: 'Display' },
  { href: '/account/activity-log', key: 'activity-log', ar: 'سجل النشاط', en: 'Activity log' },
  { href: '/account/login-history', key: 'login-history', ar: 'سجل الدخول', en: 'Login history' },
  { href: '/account/management', key: 'management', ar: 'إدارة الحساب', en: 'Account management' },
  { href: '/account/delete', key: 'delete', ar: 'حذف الحساب', en: 'Delete account' }
] as const;

/** Horizontal, scrollable section nav shared by every /account page. */
export function AccountNav({ lang, active }: { lang: Lang; active: string }) {
  return (
    <nav aria-label={t(lang, 'أقسام الحساب', 'Account sections')} className="flex flex-wrap gap-2">
      {LINKS.map((l) => {
        const on = l.key === active;
        return (
          <Link
            key={l.key}
            href={l.href}
            aria-current={on ? 'page' : undefined}
            className={`chip text-xs ${on ? '!border-gold-400/70 !bg-gold-500/15 !text-gold-200' : ''}`}
          >
            {t(lang, l.ar, l.en)}
          </Link>
        );
      })}
    </nav>
  );
}
