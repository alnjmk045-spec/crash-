'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import { ReportButton } from './ReportButton';
import { api, ago, fmt } from '@/lib/client';
import { markWatched } from '@/lib/watch-history';
import { cn } from '@/lib/utils';
import { ownThumbnail } from '@/lib/thumbnails';

export type WatchVideo = {
  id: string;
  /** Short headline above the caption; optional on older posts. */
  title?: string | null;
  caption: string;
  hashtags: string[];
  playbackUrl: string;
  thumbnailUrl: string | null;
  /** Image posts carry the picture in playbackUrl and render without a player. */
  mediaKind?: 'VIDEO' | 'IMAGE';
  /** Optional internal button under an image post. */
  ctaLabel?: string | null;
  ctaHref?: string | null;
  durationSec: number;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  saveCount: number;
  shareCount: number;
  publishedAt: string | null;
  createdAt: string;
  allowComments: boolean;
  liked?: boolean;
  saved?: boolean;
  followingAuthor?: boolean;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isCreator: boolean;
  };
};

type Comment = {
  id: string;
  body: string;
  createdAt: string;
  user: { username: string; profile: { displayName: string; avatarUrl: string | null } | null };
};

export function WatchStage({ video }: { video: WatchVideo }) {
  const [liked, setLiked] = useState(Boolean(video.liked));
  const [likes, setLikes] = useState(video.likeCount);
  const [saved, setSaved] = useState(Boolean(video.saved));
  const [saves, setSaves] = useState(video.saveCount);
  const [views, setViews] = useState(video.viewCount);
  const [shares, setShares] = useState(video.shareCount);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentCount, setCommentCount] = useState(video.commentCount);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [following, setFollowing] = useState(Boolean(video.followingAuthor));
  const videoRef = useRef<HTMLVideoElement>(null);

  // Hide this clip from every "unseen" feed the moment it is opened.
  useEffect(() => {
    markWatched(video.id);
  }, [video.id]);

  // Register the view once the clip has actually been watched for a few seconds.
  useEffect(() => {
    const id = video.id;
    const startedAt = Date.now();
    let sent = false;
    const send = (seconds: number) => {
      api<{ counted: boolean }>(`/api/videos/${id}/view`, {
        method: 'POST',
        json: { watchedSeconds: Math.max(0, Math.min(3600, Math.round(seconds))) }
      })
        .then((r) => {
          if (r?.counted) setViews((v) => v + 1);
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
  }, [video.id]);

  useEffect(() => {
    if (!video.allowComments) return;
    api<{ items: Comment[] }>(`/api/videos/${video.id}/comments`)
      .then((r) => setComments(r.items))
      .catch(() => null);
  }, [video.id, video.allowComments]);

  async function toggleLike() {
    try {
      const r = await api<{ liked: boolean; likeCount: number }>(`/api/videos/${video.id}/like`, {
        method: 'POST',
        json: {}
      });
      setLiked(r.liked);
      setLikes(r.likeCount);
    } catch {
      /* needs sign-in */
    }
  }

  async function toggleSave() {
    try {
      const r = await api<{ saved: boolean; saveCount: number }>(`/api/videos/${video.id}/save`, {
        method: 'POST',
        json: {}
      });
      setSaved(r.saved);
      if (typeof r.saveCount === 'number') setSaves(r.saveCount);
    } catch {
      /* needs sign-in */
    }
  }

  async function toggleFollow() {
    try {
      const r = await api<{ following: boolean }>(`/api/users/${video.author.username}/follow`, {
        method: 'POST',
        json: {}
      });
      setFollowing(r.following);
    } catch {
      /* needs sign-in */
    }
  }

  function share() {
    const url = `${window.location.origin}/v/${video.id}`;
    if (navigator.share) {
      navigator.share({ title: video.caption || 'FORTRESS', url }).catch(() => null);
      return;
    }
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        setCopied(true);
        setShares((s) => s + 1);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => null);
  }

  async function sendComment(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const r = await api<{ comment: Comment }>(`/api/videos/${video.id}/comments`, {
        method: 'POST',
        json: { body: text.trim() }
      });
      setComments((prev) => [r.comment, ...prev]);
      setCommentCount((c) => c + 1);
      setText('');
    } catch {
      /* needs sign-in */
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Player ------------------------------------------------------------ */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-950 shadow-card">
        <div className="relative mx-auto aspect-[9/16] max-h-[78vh] w-full sm:aspect-video">
          {video.mediaKind === 'IMAGE' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={video.playbackUrl}
              alt={video.caption || 'صورة على FORTRESS'}
              className="h-full w-full bg-ink-950 object-contain"
            />
          ) : (
            <video
              ref={videoRef}
              src={video.playbackUrl}
              poster={video.thumbnailUrl ? ownThumbnail(video.thumbnailUrl) : undefined}
              className="h-full w-full bg-ink-950 object-contain"
              controls
              playsInline
              preload="metadata"
            />
          )}
        </div>
      </div>

      {/* Title + author ---------------------------------------------------- */}
      <div className="panel p-4 sm:p-5">
        <h1 className="text-lg font-semibold leading-relaxed text-white sm:text-xl">
          {video.title || video.caption || 'فيديو على FORTRESS'}
        </h1>
        {video.title && video.caption && (
          <p className="mt-1 text-sm leading-relaxed text-white/70">{video.caption}</p>
        )}

        {video.mediaKind === 'IMAGE' && video.ctaLabel && video.ctaHref && (
          <Link
            href={video.ctaHref}
            className="mt-3 inline-flex rounded-xl bg-gold-sheen px-4 py-2.5 text-sm font-bold text-ink-950 shadow-gold transition hover:brightness-110"
          >
            {video.ctaLabel}
          </Link>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/45">
          <span>{fmt(views)} مشاهدة</span>
          <span>·</span>
          <span>{ago(video.publishedAt || video.createdAt)}</span>
          {video.durationSec > 0 && (
            <>
              <span>·</span>
              <span>
                {Math.floor(video.durationSec / 60)}:{String(video.durationSec % 60).padStart(2, '0')}
              </span>
            </>
          )}
        </div>

        {video.hashtags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {video.hashtags.slice(0, 8).map((h) => (
              <Link key={h} href={`/search?q=${encodeURIComponent(h)}`} className="chip-gold text-[11px]">
                #{h}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <Link href={`/u/${video.author.username}`} className="flex min-w-0 items-center gap-2.5">
            <Avatar src={video.author.avatarUrl} name={video.author.displayName} size={40} />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-white">{video.author.displayName}</span>
                {video.author.isCreator && <span className="chip-gold text-[10px]">منشئ</span>}
              </span>
              <span className="block truncate text-[11px] text-white/40">@{video.author.username}</span>
            </span>
          </Link>

          <button onClick={toggleFollow} className={cn('text-xs', following ? 'btn-ghost' : 'btn-gold')}>
            {following ? 'متابَع ✓' : 'متابعة'}
          </button>
        </div>

        {/* Actions ---------------------------------------------------------- */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          <ActionPill
            active={liked}
            onClick={toggleLike}
            label={fmt(likes)}
            caption="إعجاب"
            icon="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9Z"
          />
          <ActionPill
            active={saved}
            onClick={toggleSave}
            label={fmt(saves)}
            caption="حفظ"
            icon="M6 4h12v16l-6-4-6 4V4Z"
          />
          <ActionPill
            onClick={share}
            label={copied ? 'تم النسخ' : fmt(shares)}
            caption="مشاركة"
            icon="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 16V3m0 0L7 8m5-5 5 5"
          />
          <a
            href="#comments"
            className="flex flex-col items-center gap-1 rounded-xl border border-white/[0.07] bg-ink-900/60 py-2.5 text-white/80 transition hover:border-gold-500/30"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12Z" />
            </svg>
            <span className="text-[11px] font-semibold">{fmt(commentCount)}</span>
            <span className="text-[10px] text-white/40">تعليق</span>
          </a>
        </div>
      </div>

      {/* Comments ---------------------------------------------------------- */}
      {video.allowComments && (
        <div id="comments" className="panel p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">التعليقات ({fmt(commentCount)})</h2>
            <ReportButton targetType="VIDEO" targetId={video.id} lang="ar" variant="small" label="بلاغ" />
          </div>

          <form onSubmit={sendComment} className="mt-3 flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="اكتب تعليقًا…"
              className="input"
              maxLength={500}
            />
            <button disabled={busy || !text.trim()} className="btn-gold px-4">
              إرسال
            </button>
          </form>

          <div className="mt-4 space-y-3">
            {comments.length === 0 && (
              <p className="py-6 text-center text-xs text-white/40">لا توجد تعليقات بعد — كن أول من يعلّق.</p>
            )}
            {comments.map((c) => (
              <div key={c.id} className="flex gap-2.5">
                <Avatar src={c.user.profile?.avatarUrl} name={c.user.profile?.displayName || c.user.username} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white">
                    {c.user.profile?.displayName || c.user.username}
                  </p>
                  <p className="break-words text-xs leading-relaxed text-white/70">{c.body}</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="text-[10px] text-white/30">{ago(c.createdAt)}</span>
                    <ReportButton targetType="COMMENT" targetId={c.id} lang="ar" variant="small" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ActionPill({
  icon,
  label,
  caption,
  onClick,
  active
}: {
  icon: string;
  label: string;
  caption: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-1 rounded-xl border py-2.5 transition',
        active
          ? 'border-gold-500/40 bg-gold-500/15 text-gold-300'
          : 'border-white/[0.07] bg-ink-900/60 text-white/80 hover:border-gold-500/30'
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={icon} />
      </svg>
      <span className="text-[11px] font-semibold">{label}</span>
      <span className="text-[10px] text-white/40">{caption}</span>
    </button>
  );
}
