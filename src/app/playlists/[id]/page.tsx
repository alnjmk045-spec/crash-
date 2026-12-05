import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getPlaylist } from '@/lib/creator';
import { TrackView } from '@/components/community/TrackView';
import { Empty } from '@/components/community/Empty';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function PlaylistPage({ params }: { params: { id: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  let playlist;
  try {
    playlist = await getPlaylist(params.id, me?.id ?? null);
  } catch {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      {me ? <TrackView kind="video" targetId={`playlist:${playlist.id}`} title={playlist.title} href={`/playlists/${playlist.id}`} /> : null}
      <header className="panel p-5">
        <p className="eyebrow">{lang === 'ar' ? 'قائمة تشغيل' : 'Playlist'}</p>
        <h1 className="display-lg mt-2 !text-2xl">{playlist.title}</h1>
        {playlist.description ? <p className="mt-2 text-sm text-white/70">{playlist.description}</p> : null}
        <p className="muted mt-2 text-[11px]">
          <Link href={`/creators/${playlist.owner.username}`} className="hover:text-gold-300">
            {playlist.owner.profile?.displayName || playlist.owner.username}
          </Link>{' '}
          · {playlist.itemCount} {lang === 'ar' ? 'فيديو' : 'videos'}
        </p>
      </header>

      {playlist.items.length === 0 ? (
        <Empty title={lang === 'ar' ? 'القائمة فاضية.' : 'This playlist is empty.'} />
      ) : (
        <ol className="space-y-2">
          {playlist.items.map((item, i) => (
            <li key={item.id}>
              <Link href={`/v/${item.video.id}`} className="panel flex items-center gap-3 p-3 hover:border-gold-500/40">
                <span className="muted w-6 text-center text-xs">{i + 1}</span>
                {item.video.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.video.thumbnailUrl} alt="" className="h-12 w-20 rounded object-cover" loading="lazy" />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-sm text-white/90">{item.video.title || item.video.caption}</p>
                  <p className="muted text-[10px]">
                    {item.video.viewCount} 👁{item.video.status !== 'PUBLISHED' ? ` · ${item.video.status}` : ''}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
