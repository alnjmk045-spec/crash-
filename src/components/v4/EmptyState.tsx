import type { ReactNode } from 'react';

/**
 * FORTRESS V4 empty state.
 *
 * One shape for every "there is nothing here yet" moment: crest, title, one
 * line of explanation, and an optional real action. Never renders invented
 * counts or placeholder rows.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`v4-empty ${compact ? '!py-10' : ''}`}>
      <span className="v4-empty__crest" aria-hidden="true">
        {icon ?? (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 18h16M4 18 3 7l5 4 4-6 4 6 5-4-1 11" />
          </svg>
        )}
      </span>
      <p className="v4-display text-lg text-white">{title}</p>
      {description ? <p className="max-w-sm text-xs leading-relaxed text-white/45">{description}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
