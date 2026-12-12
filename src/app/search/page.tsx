'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import Link from 'next/link';
import { api, fmt } from '@/lib/client';
import { Avatar } from '@/components/Avatar';
import { VideoCard, type FeedVideo } from '@/components/VideoCard';

type SearchUser = {
  id: string;
  username: string;
  profile: { displayName: string; avatarUrl: string | null; isCreator: boolean } | null;
};

function SearchInner() {
  const params = useSearchParams();
  const q = params.get('q') || '';
  // One language per screen: the shell follows the cookie, so the result cards do too.
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  useEffect(() => {
    const m = document.cookie.match(/fortress_lang=(ar|en)/);
    if (m) setLang(m[1] as 'ar' | 'en');
  }, []);
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setUsers([]);
      setVideos([]);
      return;
    }
    setLoading(true);
    api<{ users: SearchUser[]; videos: FeedVideo[] }>(`/api/search?q=${encodeURIComponent(q)}`)
      .then((r) => {
        setUsers(r.users);
        setVideos(r.videos);
      })
      .catch(() => {
        setUsers([]);
        setVideos([]);
      })
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <main className="container-fx py-8">
      <h1 className="heading text-2xl sm:text-3xl">نتائج البحث</h1>
      <p className="muted mt-1 text-sm">
        {q ? `عن: «${q}»` : 'اكتب كلمة للبحث عن فيديوهات ومستخدمين'}
      </p>

      {loading && <div className="skeleton mt-6 h-24 w-full" />}

      {!loading && q && (
        <>
          <section className="mt-8">
            <h2 className="heading mb-3 text-lg">المستخدمون</h2>
            {users.length === 0 ? (
              <p className="muted text-sm">لا يوجد مستخدمون مطابقون.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {users.map((u) => (
                  <Link key={u.id} href={`/u/${u.username}`} className="panel flex items-center gap-3 p-3 hover:border-gold-500/40">
                    <Avatar src={u.profile?.avatarUrl} name={u.profile?.displayName || u.username} size={44} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{u.profile?.displayName || u.username}</p>
                      <p className="muted truncate text-xs">@{u.username}{u.profile?.isCreator ? ' · مبدع' : ''}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="mt-10">
            <h2 className="heading mb-3 text-lg">الفيديوهات</h2>
            {videos.length === 0 ? (
              <p className="muted text-sm">لا توجد فيديوهات مطابقة.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {videos.map((v) => <VideoCard key={v.id} video={v} lang={lang} />)}
              </div>
            )}
          </section>
        </>
      )}
      <AdsterraNativeBanner className="mt-4" />
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<main className="container-fx py-8"><div className="skeleton h-24 w-full" /></main>}>
      <SearchInner />
    </Suspense>
  );
}
