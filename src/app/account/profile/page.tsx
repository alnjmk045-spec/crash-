import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { Avatar } from '@/components/Avatar';
import { flagOf, countryName } from '@/lib/countries';
import { formatInTimezone, resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile' };

export default async function AccountProfilePage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/profile');

  const profile = await prisma.profile.findUnique({ where: { userId: me.id } });

  return (
    <AccountPageShell
      lang={lang}
      active="profile"
      kicker={t(lang, 'الملف الشخصي', 'Profile')}
      title={t(lang, 'بياناتك', 'Your details')}
      sub={t(lang, 'اللي الناس بتشوفه عنك، ومكان تعديله.', 'What people see about you, and where to change it.')}
    >
      <div className="panel flex flex-wrap items-center gap-4 p-5">
        <Avatar src={profile?.avatarUrl} name={profile?.displayName || me.username} size={64} />
        <div className="min-w-0">
          <p className="text-lg font-black text-white">{profile?.displayName || me.username}</p>
          <p className="text-xs text-white/45">@{me.username}</p>
          <p className="mt-1 text-[11px] text-white/35">{me.email}</p>
        </div>
        <div className="ms-auto flex flex-wrap gap-2">
          <Link href="/account/profile/edit" className="btn-outline text-xs">
            {t(lang, 'تعديل البيانات', 'Edit details')}
          </Link>
          <Link href="/account/profile/photo" className="btn-outline text-xs">
            {t(lang, 'تغيير الصور', 'Change photo')}
          </Link>
          <Link href={`/u/${me.username}`} className="btn-outline text-xs">
            {t(lang, 'صفحتي العامة', 'My public page')}
          </Link>
        </div>
      </div>

      <div className="panel p-5">
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">{t(lang, 'النبذة', 'Bio')}</dt>
            <dd className="max-w-[65%] text-end text-white/80">{profile?.bio || t(lang, 'مفيش نبذة بعد.', 'No bio yet.')}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">{t(lang, 'الموقع', 'Website')}</dt>
            <dd className="max-w-[65%] truncate text-end text-white/80" dir="ltr">
              {profile?.website || '—'}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">{t(lang, 'الدولة', 'Country')}</dt>
            <dd className="text-end text-white/80">
              {profile?.country ? `${flagOf(profile.country)} ${countryName(profile.country, lang)}` : '—'}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">{t(lang, 'المنطقة الزمنية', 'Time zone')}</dt>
            <dd className="text-end text-white/80" dir="ltr">
              {resolveTimezone(profile?.timezone)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">{t(lang, 'عضو من', 'Member since')}</dt>
            <dd className="text-end text-white/80">{formatInTimezone(me.createdAt, resolveTimezone(profile?.timezone), lang)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">{t(lang, 'البريد موثّق', 'Email verified')}</dt>
            <dd className="text-end text-white/80">
              {me.emailVerified ? t(lang, 'أيوه', 'Yes') : t(lang, 'لسه', 'Not yet')}
            </dd>
          </div>
        </dl>
      </div>
    </AccountPageShell>
  );
}
