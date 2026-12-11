'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from './Avatar';
import { ReportButton } from './ReportButton';
import { api, ago, fmt } from '@/lib/client';
import { cn } from '@/lib/utils';
import { ownThumbnail } from '@/lib/thumbnails';
import type { Lang } from '@/lib/i18n';

export type FeedVideo = {
  id: string;
  title?: string | null;
  caption: string;
  hashtags: string[];
  playbackUrl: string;
  thumbnailUrl: string | null;
  /** Image posts show the picture instead of a player and carry no duration. */
  mediaKind?: 'VIDEO' | 'IMAGE';
  /** Optional internal button under an image post. */
  ctaLabel?: string | null;
  ctaHref?: string | null;
  durationSec: number;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  saveCount: number;
  publishedAt: string | null;
  createdAt: string;
  liked?: boolean;
  saved?: boolean;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isCreator: boolean;
    equippedFrame?: string | null;
  };
};

export function VideoCard({ video, lang }: { video: FeedVideo; lang: Lang }) {
  const [liked, setLiked] = useState(Boolean(video.liked));
  const [likes, setLikes] = useState(video.likeCount);
  const [saved, setSaved] = useState(Boolean(video.saved));
  const [busy, setBusy] = useState(false);

  async function toggleLike(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ liked: boolean; likeCount: number }>(`/api/videos/${video.id}/like`, {
        method: 'POST',
        json: {}
      });
      setLiked(r.liked);
      setLikes(r.likeCount);
    } catch {
      /* not signed in */
    } finally {
      setBusy(false);
    }
  }

  async function toggleSave(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ saved: boolean; saveCount: number }>(`/api/videos/${video.id}/save`, {
        method: 'POST',
        json: {}
      });
      setSaved(r.saved);
    } catch {
      /* ignore */
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="group overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-850/70 transition hover:border-gold-500/30 hover:shadow-card">
      <Link href={`/v/${video.id}`} className="relative block aspect-[9/13] overflow-hidden bg-ink-900">
        {video.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={ownThumbnail(video.thumbnailUrl)}
            alt={video.caption}
            loading="lazy"
            className={cn(
              'h-full w-full transition duration-500',
              // An image post is a poster: show all of it at any card width
              // instead of cropping the sides. Videos keep the cover crop.
              video.mediaKind === 'IMAGE' ? 'object-contain' : 'object-cover group-hover:scale-105'
            )}
          />
        ) : (
          <video
            src={video.playbackUrl}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
        )}
        <span className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/10 to-transparent" />
        {video.mediaKind !== 'IMAGE' && (
          <span className="absolute end-2 top-2 rounded-md bg-ink-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-white/80">
            {Math.floor(video.durationSec / 60)}:{String(video.durationSec % 60).padStart(2, '0')}
          </span>
        )}
        <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-gold-sheen text-ink-950 shadow-gold">
            <svg viewBox="0 0 24 24" className="ms-0.5 h-5 w-5" fill="currentColor">
              <path d="M8 5v14l11-7L8 5Z" />
            </svg>
          </span>
        </span>
        <div className="absolute inset-x-0 bottom-0 p-3">
          {video.title && <p className="line-clamp-1 text-sm font-semibold text-gold-200">{video.title}</p>}
          <p className="line-clamp-2 text-sm font-medium text-white">{video.caption}</p>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-gold-200/90">
            {video.hashtags.slice(0, 3).map((h) => (
              <span key={h}>#{h}</span>
            ))}
          </div>
        </div>
      </Link>

      {video.mediaKind === 'IMAGE' && video.ctaLabel && video.ctaHref && (
        <div className="px-3 pt-3">
          <Link
            href={video.ctaHref}
            className="block rounded-xl bg-gold-sheen px-3 py-2 text-center text-xs font-bold text-ink-950 shadow-gold transition hover:brightness-110"
          >
            {video.ctaLabel}
          </Link>
        </div>
      )}

      <div className="flex items-center gap-2 p-3">
        <Link href={`/u/${video.author.username}`} className="flex min-w-0 flex-1 items-center gap-2">
          <Avatar src={video.author.avatarUrl} name={video.author.displayName} size={30} frame={video.author.equippedFrame} />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-white">
              {video.author.displayName}
            </span>
            <span className="block truncate text-[10px] text-white/40">
              {fmt(video.viewCount)} {lang === 'ar' ? 'مشاهدة' : 'views'} ·{' '}
              {ago(video.publishedAt || video.createdAt, lang)}
            </span>
          </span>
        </Link>
        <button
          onClick={toggleLike}
          aria-label="like"
          className={cn(
            'flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition',
            liked ? 'text-gold-300' : 'text-white/50 hover:text-white'
          )}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
            <path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9Z" />
          </svg>
          {fmt(likes)}
        </button>
        <button
          onClick={toggleSave}
          aria-label="save"
          className={cn('rounded-lg p-1.5 transition', saved ? 'text-gold-300' : 'text-white/50 hover:text-white')}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
            <path d="M6 4h12v16l-6-4-6 4V4Z" />
          </svg>
        </button>
        <ReportButton targetType="VIDEO" targetId={video.id} lang={lang} variant="small" label={lang === 'ar' ? 'بلاغ' : 'Report'} />
      </div>
    </article>
  );
}
