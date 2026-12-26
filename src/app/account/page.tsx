import Link from 'next/link';
import { points as fmtPoints } from '@/lib/format/money';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { getBalances, ensureAccounts } from '@/lib/wallet';
import { prisma } from '@/lib/db';
import { vipProgress } from '@/lib/levels';
import { fmt } from '@/lib/utils';
import type { Lang } from '@/lib/i18n';
import { LogoutButton } from '@/components/LogoutButton';
import { flagOf, countryName } from '@/lib/countries';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account' };

const SECTIONS = [
  { href: '/account/profile', ar: 'الملف الشخصي', en: 'Profile', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0' },
  { href: '/wallet', ar: 'المحفظة', en: 'Wallet', icon: 'M3 7h18v12H3V7Zm0 0 3-3h12l3 3M16 13h2' },
  { href: '/account/transactions', ar: 'سجل المعاملات', en: 'Transaction history', icon: 'M12 8v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4' },
  { href: '/activity', ar: 'نشاطي', en: 'My activity', icon: 'M12 8v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4' },
  { href: '/favorites', ar: 'المفضلة', en: 'Favorites', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
  { href: '/recently-viewed', ar: 'شوهد مؤخرًا', en: 'Recently viewed', icon: 'M12 8v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4' },
  { href: '/analytics', ar: 'تحليلاتي', en: 'My analytics', icon: 'M4 20V10m5 10V4m5 16v-7m5 7V8' },
  { href: '/vip', ar: 'عضوية VIP', en: 'VIP membership', icon: 'M4 18h16M4 18 3 7l5 4 4-6 4 6 5-4-1 11' },
  { href: '/notifications', ar: 'الإشعارات', en: 'Notifications', icon: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0' },
  { href: '/account/management', ar: 'إدارة الحساب', en: 'Account management', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z' },
  { href: '/account/privacy', ar: 'إعدادات الخصوصية', en: 'Privacy settings', icon: 'M6 11h12v9H6v-9Zm3 0V8a3 3 0 0 1 6 0v3' },
  { href: '/account/notifications', ar: 'إعدادات الإشعارات', en: 'Notification settings', icon: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0' },
  { href: '/account/language', ar: 'اللغة', en: 'Language', icon: 'M4 5h16M9 3v2c0 4-2 7-5 8m4-5c0 3 2 6 5 7m-2 4 4-9 4 9m-7-3h6' },
  { href: '/account/timezone', ar: 'المنطقة الزمنية', en: 'Time zone', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0 0c3-2.5 4.5-5.5 4.5-9S15 5.5 12 3M12 21c-3-2.5-4.5-5.5-4.5-9S9 5.5 12 3M3.5 9h17M3.5 15h17' },
  { href: '/account/display', ar: 'العرض', en: 'Display', icon: 'M3 5h18v11H3V5Zm5 15h8m-4-4v4' },
  { href: '/account/activity-log', ar: 'سجل النشاط', en: 'Activity log', icon: 'M12 8v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4' },
  { href: '/account/login-history', ar: 'سجل الدخول', en: 'Login history', icon: 'M12 8v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4' },
  { href: '/account/delete', ar: 'حذف الحساب', en: 'Delete account', icon: 'M6 7h12M9 7V5h6v2m-8 0 1 13h8l1-13M10 11v6m4-6v6' },
  { href: '/account/security', ar: 'الأمان', en: 'Security', icon: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm-3 9 2 2 4-4' },
  { href: '/contact', ar: 'اتصل بنا', en: 'Contact us', icon: 'M3 6h18v12H3V6Zm0 0 9 7 9-7' },
  { href: '/support', ar: 'الدعم المباشر', en: 'Live support', icon: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2Zm16 0a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2Z' },
  { href: '/terms', ar: 'الشروط والأحكام', en: 'Terms', icon: 'M6 3h8l4 4v14H6V3Zm8 0v4h4M9 12h6M9 16h6' },
  { href: '/privacy', ar: 'سياسة الخصوصية', en: 'Privacy policy', icon: 'M6 11h12v9H6v-9Zm3 0V8a3 3 0 0 1 6 0v3' }
] as const;

export default async function AccountPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account');

  await ensureAccounts(me.id);
  const [balances, profile] = await Promise.all([
    getBalances(me.id),
    prisma.profile.findUnique({ where: { userId: me.id }, select: { displayName: true, avatarUrl: true, country: true } })
  ]);
  const vip = vipProgress(me.pointsBalance);

  return (
    <div className="space-y-6">
      <header className="fx-page-hero fx-rise">
          <img className="ph-art" src="/3d/obj-bar.webp" alt="" width={360} height={360} decoding="async" />
          <div className="pointer-events-none absolute -end-16 -top-20 h-56 w-56 rounded-full bg-gold-500/15 blur-3xl" />
        <div className="relative flex items-center gap-3 sm:gap-5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-gold-400/60 bg-gold-500/15 text-2xl font-black text-gold-300 shadow-[0_0_28px_rgba(212,175,55,.3)] sm:h-20 sm:w-20 sm:text-3xl">
            {(profile?.displayName || me.username).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-xl font-black text-white sm:text-2xl">{profile?.displayName || me.username}</h1>
            <p className="truncate text-xs text-white/45">@{me.username}</p>
            <p className="mt-1 truncate text-[11px] text-white/35">{me.email}</p>
            {profile?.country ? (
              <span
                className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-gold-500/25 bg-gold-500/10 px-2.5 py-1 text-[11px] font-semibold text-gold-200"
                title={countryName(profile.country, lang)}
              >
                <span className="text-sm leading-none">{flagOf(profile.country)}</span>
                {countryName(profile.country, lang)}
              </span>
            ) : null}
          </div>
          <div className="ms-auto hidden rounded-2xl border border-gold-500/30 bg-black/30 px-4 py-3 text-center sm:block">
            <p className="text-[10px] uppercase tracking-widest text-white/40">
              {lang === 'ar' ? 'العضوية' : 'Membership'}
            </p>
            <p className="text-sm font-black text-gold-300">
              {vip.tier ? (lang === 'ar' ? vip.tier.name : vip.tier.nameEn) : lang === 'ar' ? 'عضو جديد' : 'New member'}
            </p>
          </div>
        </div>

        <div className="relative mt-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-white/45">
            <span>
              {fmtPoints(me.pointsBalance, lang)} ★
            </span>
            <span>
              {vip.isMax
                ? lang === 'ar' ? 'أعلى مستوى' : 'Max level'
                : `${fmtPoints(vip.remaining, lang)} ★ → ${lang === 'ar' ? vip.nextTier?.name : vip.nextTier?.nameEn}`}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-gold-600 to-gold-300" style={{ width: `${vip.percent}%` }} />
          </div>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ['PLAY', lang === 'ar' ? 'رصيد اللعب' : 'Play balance', '★'],
            ['DEMO', lang === 'ar' ? 'رصيد تجريبي' : 'Demo balance', '◈'],
            ['REWARD', lang === 'ar' ? 'نقاط المكافآت' : 'Reward points', '✦'],
            ['CASH', lang === 'ar' ? 'الرصيد النقدي' : 'Cash balance', '¤']
          ] as const
        ).map(([kind, label, sym]) => (
          <div key={kind} className="fx-card">
            <p className="text-[10px] uppercase tracking-widest text-white/40">{label}</p>
            <p className="mt-1 font-display text-2xl font-black text-gold-300">
              {fmtPoints(balances[kind], lang)} <span className="text-sm text-white/35">{sym}</span>
            </p>
          </div>
        ))}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.filter((s) => s.href !== '/account/delete').map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="fx-card group flex items-center gap-3 !py-3.5"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-500/10 text-gold-300">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d={s.icon} />
              </svg>
            </span>
            <span className="flex-1 text-sm font-semibold text-white/80 group-hover:text-white">{lang === 'ar' ? s.ar : s.en}</span>
            <span className="text-white/25 transition group-hover:text-gold-300" aria-hidden>
              →
            </span>
          </Link>
        ))}
        <LogoutButton label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign out'} />
      </section>

      <section className="mt-4 border-t border-white/10 pt-4">
        <p className="mb-2 px-1 text-[10px] uppercase tracking-widest text-white/30">
          {lang === 'ar' ? 'إجراءات على الحساب' : 'Account actions'}
        </p>
        {SECTIONS.filter((s) => s.href === '/account/delete').map((s) => (
          <Link key={s.href} href={s.href} className="fx-card group flex items-center gap-3 !py-3.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-red-500/10 text-red-300">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d={s.icon} />
              </svg>
            </span>
            <span className="flex-1 text-sm font-semibold text-red-200/80 group-hover:text-red-200">{lang === 'ar' ? s.ar : s.en}</span>
            <span className="text-white/25 transition group-hover:text-red-300" aria-hidden>
              →
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
