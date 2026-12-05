import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { ProfilePhotoForm } from '@/components/account/ProfilePhotoForm';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile photo' };

export default async function ProfilePhotoPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/profile/photo');

  return (
    <AccountPageShell
      lang={lang}
      active="profile"
      kicker={t(lang, 'الملف الشخصي', 'Profile')}
      title={t(lang, 'الصورة والغلاف', 'Photo and cover')}
      sub={t(lang, 'صورتك الرمزية وصورة الغلاف اللي فوق صفحتك.', 'Your avatar and the cover image on your page.')}
    >
      <ProfilePhotoForm lang={lang} />
    </AccountPageShell>
  );
}
