import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { ProfileEditForm } from '@/components/account/ProfileEditForm';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit profile' };

export default async function EditProfilePage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/profile/edit');

  return (
    <AccountPageShell
      lang={lang}
      active="profile"
      kicker={t(lang, 'الملف الشخصي', 'Profile')}
      title={t(lang, 'تعديل البيانات', 'Edit details')}
      sub={t(lang, 'الاسم والنبذة والموقع والدولة.', 'Name, bio, website and country.')}
    >
      <ProfileEditForm lang={lang} />
    </AccountPageShell>
  );
}
