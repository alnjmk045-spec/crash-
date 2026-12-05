import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { PlaylistManager } from '@/components/community/PlaylistManager';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function StudioPlaylistsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/studio/playlists');

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <nav className="muted flex items-center gap-2 text-[11px]">
        <Link href="/studio" className="hover:text-gold-300">
          {lang === 'ar' ? 'الاستوديو' : 'Studio'}
        </Link>
        <span>/</span>
        <span>{lang === 'ar' ? 'قوائم التشغيل' : 'Playlists'}</span>
      </nav>
      <header>
        <p className="eyebrow">{lang === 'ar' ? 'المبدع' : 'Creator'}</p>
        <h1 className="display-lg mt-2 !text-2xl">{lang === 'ar' ? 'قوائم التشغيل' : 'Playlists'}</h1>
        <p className="lede mt-2 text-sm">{lang === 'ar' ? 'رتّب فيديوهاتك في قوائم يشوفها الجمهور.' : 'Group your videos into playlists your audience can follow.'}</p>
      </header>
      <PlaylistManager lang={lang} />
      <p className="muted text-[11px]">
        {lang === 'ar' ? 'لإضافة فيديو: افتح ' : 'To add a video, open '}
        <Link href="/studio/analytics" className="text-gold-300">
          {lang === 'ar' ? 'تحليلات المبدع' : 'creator analytics'}
        </Link>
        {lang === 'ar' ? ' واختار القائمة جانب أقوى فيديوهاتك.' : ' and pick a playlist next to your top videos.'}
      </p>
    </div>
  );
}
