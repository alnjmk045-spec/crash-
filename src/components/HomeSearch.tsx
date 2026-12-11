'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { Avatar } from '@/components/Avatar';
import { ownThumbnail } from '@/lib/thumbnails';

type U = { id: string; username: string; profile: { displayName: string; avatarUrl: string | null; isCreator: boolean } | null };
type V = { id: string; caption: string; thumbnailUrl: string | null; author: { username: string; displayName: string } };

export function HomeSearch({ lang }: { lang: 'ar' | 'en' }) {
  const ar = lang === 'ar';
  const router = useRouter();
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<U[]>([]);
  const [videos, setVideos] = useState<V[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setUsers([]);
      setVideos([]);
      setErr('');
      return;
    }
    setLoading(true);
    const h = window.setTimeout(() => {
      api<{ users: U[]; videos: V[] }>(`/api/search?q=${encodeURIComponent(term)}`)
        .then((r) => {
          setUsers(r.users.slice(0, 5));
          setVideos(r.videos.slice(0, 5));
          setErr('');
        })
        .catch(() => setErr(ar ? 'تعذّر البحث الآن، حاول بعد قليل' : 'Search is unavailable, try again shortly'))
        .finally(() => setLoading(false));
    }, 300);
    return () => window.clearTimeout(h);
  }, [q, ar]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const term = q.trim();
  const empty = term.length >= 2 && !loading && !err && users.length === 0 && videos.length === 0;

  return (
    <div ref={box} className="relative z-30" role="search">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (term.length >= 2) router.push(`/search?q=${encodeURIComponent(term)}`);
        }}
        className="flex items-center gap-2 rounded-2xl border border-gold-500/30 bg-black/60 px-3 py-1.5 shadow-[0_0_30px_rgba(240,205,92,.08)] backdrop-blur focus-within:border-gold-400/70"
      >
        <svg className="h-5 w-5 shrink-0 text-gold-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          maxLength={60}
          aria-label={ar ? 'بحث' : 'Search'}
          placeholder={ar ? 'ابحث عن مستخدم أو فيديو...' : 'Search users or videos...'}
          className="h-10 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
        />
        <button type="submit" className="btn-gold h-9 shrink-0 rounded-xl px-4 text-xs font-bold">
          {ar ? 'بحث' : 'Search'}
        </button>
      </form>

      {open && term.length >= 2 && (
        <div className="absolute inset-x-0 top-full mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-gold-500/25 bg-ink-950/97 p-2 shadow-2xl backdrop-blur-xl">
          {loading && <p className="p-3 text-xs text-white/50">{ar ? 'جارٍ البحث...' : 'Searching...'}</p>}
          {err && <p className="p-3 text-xs text-ruby-300">{err}</p>}
          {empty && <p className="p-3 text-xs text-white/50">{ar ? 'لا نتائج' : 'No results'}</p>}
          {users.length > 0 && (
            <div>
              <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-gold-400">{ar ? 'مستخدمون' : 'Users'}</p>
              {users.map((u) => (
                <Link key={u.id} href={`/u/${u.username}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-white/5">
                  <Avatar src={u.profile?.avatarUrl} name={u.profile?.displayName ?? u.username} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-white">{u.profile?.displayName ?? u.username}</span>
                    <span className="block truncate text-[11px] text-white/45">@{u.username}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
          {videos.length > 0 && (
            <div>
              <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-gold-400">{ar ? 'فيديوهات' : 'Videos'}</p>
              {videos.map((v) => (
                <Link key={v.id} href={`/v/${v.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-white/5">
                  <span className="h-11 w-8 shrink-0 overflow-hidden rounded-md bg-ink-800">
                    {v.thumbnailUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={ownThumbnail(v.thumbnailUrl)} alt="" className="h-full w-full object-cover" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-white">{v.caption || (ar ? 'فيديو' : 'Video')}</span>
                    <span className="block truncate text-[11px] text-white/45">@{v.author.username}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
          {term.length >= 2 && (
            <Link href={`/search?q=${encodeURIComponent(term)}`} className="mt-1 block rounded-xl px-3 py-2 text-center text-xs font-semibold text-gold-300 hover:bg-white/5">
              {ar ? 'كل النتائج' : 'See all results'}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
