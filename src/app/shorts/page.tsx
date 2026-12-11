'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { useSearchParams } from 'next/navigation';
import { api, ago, fmt } from '@/lib/client';
import { Avatar } from '@/components/Avatar';
import { AdSlot } from '@/components/AdSlot';
import { AdSenseUnit } from '@/components/AdSense';
import { ReportButton } from '@/components/ReportButton';
import { clearWatched, getWatched, markWatched } from '@/lib/watch-history';
import { cn } from '@/lib/utils';

type Short = {
  id: string;
  title?: string | null;
  caption: string;
  hashtags: string[];
  playbackUrl: string;
  thumbnailUrl: string | null;
  mediaKind?: 'VIDEO' | 'IMAGE';
  ctaLabel?: string | null;
  ctaHref?: string | null;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  saveCount: number;
  liked?: boolean;
  saved?: boolean;
  publishedAt: string | null;
  createdAt: string;
  author: { id: string; username: string; displayName: string; avatarUrl: string | null; isCreator: boolean };
};

type Comment = {
  id: string;
  body: string;
  createdAt: string;
  user: { username: string; profile: { displayName: string; avatarUrl: string | null } | null };
};

export default function ShortsPage() {
  const params = useSearchParams();
  const sort = params.get('sort') === 'latest' ? 'latest' : 'trending';
  const startId = params.get('v');
  const [items, setItems] = useState<Short[]>([]);
  // True when the platform itself has no videos yet, which is a different
  // screen from "you have watched everything": nothing to rewatch, nothing to
  // promise. Set only on the first page, only when it comes back empty.
  const [platformEmpty, setPlatformEmpty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  // One language per screen: the shell already follows the cookie, so the
  // feed's own copy must follow it too. Member content (video titles, names,
  // comments) stays in whatever language its author wrote it in.
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  useEffect(() => {
    const m = document.cookie.match(/fortress_lang=(ar|en)/);
    setLang(m?.[1] === 'en' ? 'en' : 'ar');
  }, []);
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [commentsFor, setCommentsFor] = useState<Short | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  // Every request carries the device's watch history so a clip never shows up
  // twice. Signed-in viewers also get server-side `unseen=1` filtering.
  const load = useCallback(
    async (next?: string | null) => {
      const qs = new URLSearchParams({ sort, limit: '8', unseen: '1' });
      if (next) qs.set('cursor', next);
      const watched = getWatched();
      if (watched.length) qs.set('exclude', watched.slice(0, 200).join(','));
      const res = await api<{ items: Short[]; nextCursor: string | null }>(`/api/videos?${qs.toString()}`);
      setItems((prev) => {
        const merged = next ? [...prev, ...res.items] : res.items;
        const seen = new Set<string>();
        return merged.filter((v) => (seen.has(v.id) ? false : (seen.add(v.id), true)));
      });
      setCursor(res.nextCursor);
      if (!next && res.items.length === 0) {
        const any = await api<{ items: Short[] }>(`/api/videos?sort=latest&limit=1`)
          .then((r) => r.items.length === 0)
          .catch(() => false);
        setPlatformEmpty(any);
      }
      setLoading(false);
    },
    [sort]
  );

  // Boot: if a specific clip was requested, fetch it directly and pin it as the
  // first item — the old code only searched the first page of 8, which is why
  // tapping a video used to drop you at the top of the old feed.
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    (async () => {
      const pinned = startId
        ? await api<{ video: Short }>(`/api/videos/${startId}`)
            .then((r) => r.video)
            .catch(() => null)
        : null;
      await load().catch(() => setLoading(false));
      if (pinned) {
        setItems((prev) => [pinned, ...prev.filter((v) => v.id !== pinned.id)]);
        setActive(0);
        containerRef.current?.scrollTo({ top: 0 });
      }
    })().catch(() => setLoading(false));
  }, [load, startId]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const raw = (e.target as HTMLElement).dataset.index;
          if (raw === undefined) return; // ad slide
          const idx = Number(raw);
          if (Number.isNaN(idx)) return;
          setActive(idx);
          if (idx >= items.length - 2 && cursor) load(cursor).catch(() => null);
        });
      },
      { root, threshold: 0.6 }
    );
    Array.from(root.children).forEach((c) => obs.observe(c));
    return () => obs.disconnect();
  }, [items.length, cursor, load]);

  // --- Playback control ----------------------------------------------------
  // Only the active clip may play. Every other <video> is paused, muted and
  // rewound, which is what stops the "all audio at once / only the first clip
  // is audible" bug and saves bandwidth on long feeds.
  useEffect(() => {
    videoRefs.current.forEach((el, i) => {
      if (!el) return;
      if (i === active) {
        el.muted = muted;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => null);
      } else {
        el.pause();
        el.muted = true;
        try {
          el.currentTime = 0;
        } catch {
          /* not seekable yet */
        }
      }
    });
  }, [active, muted, items.length]);

  // --- View tracking -------------------------------------------------------
  // A view is registered once the clip has actually been watched for a few
  // seconds, and again on swipe-away if it was left early. The server dedupes
  // per viewer per 6-hour bucket, so re-sending is harmless.
  const activeId = items[active]?.id;

  // Marking locally means the very next feed request already excludes it.
  useEffect(() => {
    if (activeId) markWatched(activeId);
  }, [activeId]);

  const [progress, setProgress] = useState(0);
  useEffect(() => setProgress(0), [activeId]);

  useEffect(() => {
    if (!activeId) return;
    const id = activeId;
    const startedAt = Date.now();
    let sent = false;

    const send = (seconds: number) => {
      const watchedSeconds = Math.max(0, Math.min(3600, Math.round(seconds)));
      api<{ counted: boolean; qualified: boolean }>(`/api/videos/${id}/view`, {
        method: 'POST',
        json: { watchedSeconds }
      })
        .then((r) => {
          if (r?.counted) {
            setItems((prev) => prev.map((v) => (v.id === id ? { ...v, viewCount: v.viewCount + 1 } : v)));
          }
        })
        .catch(() => null);
    };

    const timer = setTimeout(() => {
      sent = true;
      send(4);
    }, 4000);

    return () => {
      clearTimeout(timer);
      if (sent) return;
      const elapsed = (Date.now() - startedAt) / 1000;
      if (elapsed >= 1) send(elapsed);
    };
  }, [activeId]);

  async function toggleLike(s: Short) {
    try {
      const r = await api<{ liked: boolean; likeCount: number }>(`/api/videos/${s.id}/like`, {
        method: 'POST',
        json: {}
      });
      setItems((prev) => prev.map((v) => (v.id === s.id ? { ...v, liked: r.liked, likeCount: r.likeCount } : v)));
    } catch {
      /* auth */
    }
  }

  async function toggleSave(s: Short) {
    try {
      const r = await api<{ saved: boolean; saveCount: number }>(`/api/videos/${s.id}/save`, {
        method: 'POST',
        json: {}
      });
      setItems((prev) => prev.map((v) => (v.id === s.id ? { ...v, saved: r.saved, saveCount: r.saveCount } : v)));
    } catch {
      /* auth */
    }
  }

  function share(s: Short) {
    const url = `${window.location.origin}/v/${s.id}`;
    if (navigator.share) navigator.share({ title: 'FORTRESS', url }).catch(() => null);
    else navigator.clipboard?.writeText(url).catch(() => null);
  }

  return (
    <div className="-mx-4 -my-6 sm:mx-0 sm:my-0">
      <div className="mb-3 flex items-center justify-between px-4 sm:px-0">
        <h1 className="fx-title text-2xl sm:text-3xl">FORTRESS SHORTS</h1>
        <div className="flex gap-1">
          <Link href="/shorts?sort=trending" className={cn('tab', sort === 'trending' && 'tab-active')}>
            {L('الرائج','Trending')}
          </Link>
          <Link href="/shorts?sort=latest" className={cn('tab', sort === 'latest' && 'tab-active')}>
            {L('الأحدث','Latest')}
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid h-[70vh] place-items-center text-sm text-white/40">{L('جارٍ التحميل…','Loading…')}</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center">
          <div className="max-w-xs px-4">
            <p className="text-3xl">👑</p>
            {platformEmpty ? (
              <>
                <p className="mt-3 text-sm font-semibold text-white">{L('لسه مفيش فيديوهات على المنصة','No videos on the platform yet')}</p>
                <p className="mt-1 text-xs text-white/45">{L('أول ما حد يرفع فيديو هيظهر هنا، وتقدر تكون أول واحد.','As soon as someone uploads a video it appears here, and you can be the first.')}</p>
                <div className="mt-4 flex justify-center">
                  <Link href="/upload" className="btn-gold text-xs">
                    {L('ارفع فيديو','Upload a video')}
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm font-semibold text-white">{L('شاهدت كل الفيديوهات المتاحة','You have watched every available video')}</p>
                <p className="mt-1 text-xs text-white/45">
                  {L('مفيش فيديو جديد لسه ما شفتهوش. تقدر تعيد من الأول أو ترفع فيديو بنفسك.','There is no video left that you have not seen. You can start over, or upload one yourself.')}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    onClick={() => {
                      clearWatched();
                      setLoading(true);
                      load().catch(() => setLoading(false));
                    }}
                    className="btn-ghost text-xs"
                  >
                    {L('إعادة العرض من الأول','Start over')}
                  </button>
                  <Link href="/upload" className="btn-gold text-xs">
                    {L('ارفع فيديو','Upload a video')}
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="no-scrollbar h-[calc(100dvh-15rem)] snap-y snap-mandatory overflow-y-scroll rounded-2xl"
        >
          {items.map((s, i) => (
            <Fragment key={s.id}>
            <section
              data-index={i}
              className={
                s.mediaKind === 'IMAGE'
                  ? 'relative w-full snap-start bg-ink-950 py-3'
                  : 'relative flex h-full snap-start items-center justify-center overflow-hidden bg-ink-950'
              }
            >
              {s.mediaKind === 'IMAGE' ? (
                // An image post: the picture is shown whole, never cropped, and
                // the bottom of the card is left free for the caption and the
                // post's own button, so nothing ever sits on the artwork.
                // A picture is not a video: it sits in normal flow, whole, and
                // the caption and button follow underneath it. Nothing is drawn
                // over the artwork and the page scrolls if it needs to.
                <div className="w-full px-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.playbackUrl}
                    alt={s.caption}
                    className="mx-auto w-full rounded-xl bg-ink-950 object-contain"
                    loading={Math.abs(i - active) <= 1 ? 'eager' : 'lazy'}
                  />
                  <div className="mt-3 space-y-3">
                    {s.title && <p className="text-sm font-semibold text-gold-200">{s.title}</p>}
                    <p className="text-sm leading-relaxed text-white">{s.caption}</p>
                    <Link href={`/u/${s.author.username}`} className="flex items-center gap-2">
                      <Avatar src={s.author.avatarUrl} name={s.author.displayName} size={30} />
                      <span className="text-xs text-white/70">@{s.author.username}</span>
                      <span className="text-xs text-white/40">· {ago(s.publishedAt || s.createdAt, lang)}</span>
                    </Link>
                    {s.ctaLabel && s.ctaHref && (
                      <Link
                        href={s.ctaHref}
                        className="block rounded-xl bg-gold-sheen px-4 py-3 text-center text-sm font-bold text-ink-950 shadow-gold transition hover:brightness-110"
                      >
                        {s.ctaLabel}
                      </Link>
                    )}
                    <div className="flex items-center justify-between gap-1 pt-1">
                      <ActionBtn
                        onClick={() => toggleLike(s)}
                        active={s.liked}
                        label={fmt(s.likeCount)}
                        icon="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9Z"
                      />
                      <ActionBtn
                        onClick={() => setCommentsFor(s)}
                        label={fmt(s.commentCount)}
                        icon="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12Z"
                      />
                      <ActionBtn
                        onClick={() => share(s)}
                        label={L('مشاركة','Share')}
                        icon="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 16V3m0 0L7 8m5-5 5 5"
                      />
                      <ActionBtn
                        onClick={() => toggleSave(s)}
                        active={s.saved}
                        label={fmt(s.saveCount)}
                        icon="M6 4h12v16l-6-4-6 4V4Z"
                      />
                      <ReportButton targetType="VIDEO" targetId={s.id} lang={lang} />
                    </div>
                  </div>
                </div>
              ) : (
                <video
                  ref={(el) => {
                    videoRefs.current[i] = el;
                  }}
                  src={s.playbackUrl}
                  poster={s.thumbnailUrl || undefined}
                  className="h-full w-full object-contain"
                  loop
                  playsInline
                  muted={muted}
                  preload={Math.abs(i - active) <= 1 ? 'auto' : 'none'}
                  onClick={() => setMuted((m) => !m)}
                  onTimeUpdate={(e) => {
                    if (i !== active) return;
                    const el = e.currentTarget;
                    if (el.duration > 0) setProgress((el.currentTime / el.duration) * 100);
                  }}
                />
              )}

              {i === active && (
                <div className="absolute inset-x-0 top-0 h-0.5 bg-white/10">
                  <div
                    className="h-full bg-gold-sheen transition-[width] duration-200"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>
              )}

              <button
                onClick={() => setMuted((m) => !m)}
                className="absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-ink-950/60 text-white/80 backdrop-blur"
                aria-label="mute"
              >
                {muted ? '🔇' : '🔊'}
              </button>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-transparent p-4 pb-6">
                <div className="pointer-events-auto flex items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${s.author.username}`} className="flex items-center gap-2">
                      <Avatar src={s.author.avatarUrl} name={s.author.displayName} size={34} />
                      <span className="text-sm font-semibold text-white">@{s.author.username}</span>
                      {s.author.isCreator && <span className="chip-gold text-[10px]">{L('منشئ','Creator')}</span>}
                    </Link>
                    {s.title && <p className="mt-2 line-clamp-1 text-sm font-semibold text-gold-200">{s.title}</p>}
                    <p className="mt-2 line-clamp-2 text-sm text-white/90">{s.caption}</p>
                    <p className="mt-1 text-[11px] text-gold-300/90">
                      {s.hashtags.slice(0, 4).map((h) => `#${h} `)}
                    </p>
                    <p className="mt-1 text-[10px] text-white/40">
                      {fmt(s.viewCount)} {L('مشاهدة','views')} · {ago(s.publishedAt || s.createdAt, lang)}
                    </p>
                  </div>

                  <div className="flex flex-col items-center gap-3">
                    <ActionBtn
                      onClick={() => toggleLike(s)}
                      active={s.liked}
                      label={fmt(s.likeCount)}
                      icon="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9Z"
                    />
                    <ActionBtn
                      onClick={() => setCommentsFor(s)}
                      label={fmt(s.commentCount)}
                      icon="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12Z"
                    />
                    <ActionBtn
                      onClick={() => share(s)}
                      label={L('مشاركة','Share')}
                      icon="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 16V3m0 0L7 8m5-5 5 5"
                    />
                    <ActionBtn
                      onClick={() => toggleSave(s)}
                      active={s.saved}
                      label={fmt(s.saveCount)}
                      icon="M6 4h12v16l-6-4-6 4V4Z"
                    />
                    <ReportButton targetType="VIDEO" targetId={s.id} lang={lang} />
                  </div>
                </div>
              </div>
            </section>
            {(i + 1) % 4 === 0 && (
              <section className="relative flex h-full snap-start items-center justify-center bg-ink-950 p-4">
                <div className="w-full max-w-sm">
                  <AdSlot placement="SHORTS" />
                  <AdSenseUnit format="rectangle" className="mt-3" />
                </div>
              </section>
            )}
            </Fragment>
          ))}
          <div className="grid min-h-40 place-items-center bg-ink-950 py-3">
            <div className="w-64">
              <AdSlot placement="SHORTS" compact />
              <AdSenseUnit format="horizontal" className="mt-3" />
              <AdsterraNativeBanner className="mt-3" minHeight={120} />
            </div>
          </div>
        </div>
      )}

      {commentsFor && <CommentsDrawer video={commentsFor} onClose={() => setCommentsFor(null)} />}
    </div>
  );
}

function ActionBtn({
  icon,
  label,
  onClick,
  active
}: {
  icon: string;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 text-white/85">
      <span
        className={cn(
          'grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-ink-950/50 backdrop-blur transition',
          active && 'border-gold-500/50 bg-gold-500/20 text-gold-300'
        )}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d={icon} />
        </svg>
      </span>
      <span className="text-[10px]">{label}</span>
    </button>
  );
}

function CommentsDrawer({ video, onClose }: { video: Short; onClose: () => void }) {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  useEffect(() => {
    const m = document.cookie.match(/fortress_lang=(ar|en)/);
    setLang(m?.[1] === 'en' ? 'en' : 'ar');
  }, []);
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const [items, setItems] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ items: Comment[] }>(`/api/videos/${video.id}/comments`)
      .then((r) => setItems(r.items))
      .catch(() => null);
  }, [video.id]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const r = await api<{ comment: Comment }>(`/api/videos/${video.id}/comments`, {
        method: 'POST',
        json: { body: text.trim() }
      });
      setItems((prev) => [r.comment, ...prev]);
      setText('');
    } catch {
      /* auth */
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="flex h-[70vh] w-full max-w-lg flex-col rounded-t-2xl border border-white/10 bg-ink-850 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
          <h3 className="text-sm font-semibold text-white">{L('التعليقات','Comments')} ({items.length})</h3>
          <button onClick={onClose} className="text-white/50 hover:text-white">✕</button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {items.length === 0 && <p className="text-center text-xs text-white/40">{L('لا توجد تعليقات بعد.','No comments yet.')}</p>}
          {items.map((c) => (
            <div key={c.id} className="flex gap-2">
              <Avatar src={c.user.profile?.avatarUrl} name={c.user.profile?.displayName || c.user.username} size={30} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  {c.user.profile?.displayName || c.user.username}
                </p>
                <p className="break-words text-xs text-white/70">{c.body}</p>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="text-[10px] text-white/30">{ago(c.createdAt)}</span>
                  <ReportButton targetType="COMMENT" targetId={c.id} lang={lang} variant="small" />
                </div>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={send} className="flex gap-2 border-t border-white/[0.06] p-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={L('أضف تعليقًا…','Add a comment…')}
            className="input"
            maxLength={500}
          />
          <button disabled={busy || !text.trim()} className="btn-gold px-4">
            {L('إرسال','Send')}
          </button>
        </form>
      </div>
    </div>
  );
}
