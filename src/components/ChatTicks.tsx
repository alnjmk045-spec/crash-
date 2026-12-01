/** WhatsApp-style status marks: one grey tick = sent, two grey = delivered, two blue = read. */
export function ChatTicks({ status, className = '' }: { status?: 'sent' | 'delivered' | 'read'; className?: string }) {
  if (!status) return null;
  const color = status === 'read' ? '#4fb4ff' : 'rgba(255,255,255,.55)';
  const label = status === 'read' ? 'Read' : status === 'delivered' ? 'Delivered' : 'Sent';
  return (
    <svg viewBox="0 0 20 12" width="16" height="10" className={className} role="img" aria-label={label} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 6.5 L5 10 L11.5 2" />
      {status !== 'sent' && <path d="M8 8.5 L9.5 10 L16 2" />}
    </svg>
  );
}

export function TypingDots({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-gold-300" aria-live="polite">
      <span className="inline-flex gap-0.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold-300" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </span>
      {label}
    </span>
  );
}
