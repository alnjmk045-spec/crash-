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
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        initials || 'F'
      )}
    </span>
  );
}
