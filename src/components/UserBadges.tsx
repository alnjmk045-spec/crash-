import { badgesFor, badgeLabel, type BadgeInput } from '@/lib/badges';

/**
 * Small inline SVG marks rendered next to a display name.
 * Kept as plain SVG (no icon library) so they render on the server too.
 */

function CheckMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none">
      <path
        d="M5 12.5l4.2 4.2L19 7"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CrownMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="currentColor">
      <path d="M3 8.5l3.6 3.2L12 5l5.4 6.7L21 8.5l-1.6 9.2a1 1 0 0 1-1 .8H5.6a1 1 0 0 1-1-.8L3 8.5z" />
    </svg>
  );
}

function ShieldMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="currentColor">
      <path d="M12 2l7.5 3v6.2c0 4.6-3.1 8.7-7.5 10.8C7.6 19.9 4.5 15.8 4.5 11.2V5L12 2z" />
    </svg>
  );
}

export function VerifiedCheck({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      title={badgeLabel('verified')}
      aria-label={badgeLabel('verified')}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-sky-500 text-white shadow-[0_0_0_2px_rgba(14,165,233,0.18)] ${className}`}
      style={{ width: size, height: size }}
    >
      <CheckMark size={Math.round(size * 0.68)} />
    </span>
  );
}

export function OwnerBadge({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      title={badgeLabel('owner')}
      aria-label={badgeLabel('owner')}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-yellow-600 text-ink-950 shadow-[0_0_0_2px_rgba(251,191,36,0.2)] ${className}`}
      style={{ width: size, height: size }}
    >
      <CrownMark size={Math.round(size * 0.66)} />
    </span>
  );
}

export function AdminBadge({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      title={badgeLabel('admin')}
      aria-label={badgeLabel('admin')}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-ink-950 shadow-[0_0_0_2px_rgba(16,185,129,0.2)] ${className}`}
      style={{ width: size, height: size }}
    >
      <ShieldMark size={Math.round(size * 0.62)} />
    </span>
  );
}

/** Renders every badge the account has earned, in priority order. */
export function UserBadges({
  user,
  size = 16,
  className = ''
}: {
  user: BadgeInput | null | undefined;
  size?: number;
  className?: string;
}) {
  const set = badgesFor(user);
  if (!set.verified && !set.owner && !set.admin) return null;
  return (
    <span className={`inline-flex items-center gap-1 align-middle ${className}`}>
      {set.owner && <OwnerBadge size={size} />}
      {set.admin && <AdminBadge size={size} />}
      {set.verified && <VerifiedCheck size={size} />}
    </span>
  );
}
