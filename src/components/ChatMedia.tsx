'use client';

/** Renders an attachment inside a chat bubble. URLs are validated server-side before they are stored. */
export function ChatMedia({ url, type }: { url?: string | null; type?: string | null }) {
  if (!url) return null;
  if (type === 'audio') return <audio controls preload="none" src={url} className="mb-1 h-10 w-56 max-w-full" />;
  if (type === 'video') return <video controls preload="metadata" playsInline src={url} className="mb-1 max-h-64 w-full rounded-lg" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" loading="lazy" className="mb-1 max-h-64 w-full rounded-lg object-cover" />
    </a>
  );
}
