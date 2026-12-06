'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { frameByCode } from '@/lib/frames';

export function Avatar({
  src,
  name,
  size = 40,
  className,
  frame
}: {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
  /** Equipped avatar-frame code (see lib/frames.ts). */
  frame?: string | null;
}) {
  // An external avatar that fails to load (the seeded demo creators point at a
  // third-party avatar service) must not leave a broken image: the initials are
  // the fallback, and they are ours.
  const [broken, setBroken] = useState(false);
  const frameDef = frameByCode(frame);
  if (frameDef) {
    const ring = Math.max(2, Math.round(size * 0.06));
    return (
      <span
        className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br', frameDef.ring)}
        style={{ width: size + ring * 2, height: size + ring * 2, padding: ring }}
        title={frameDef.nameAr}
      >
        <Avatar src={src} name={name} size={size} className={className} />
      </span>
    );
  }
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold-500/30 bg-gradient-to-br from-gold-500/25 to-ink-800 font-semibold text-gold-200',
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
      aria-hidden
    >
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        initials || 'F'
      )}
    </span>
  );
}
