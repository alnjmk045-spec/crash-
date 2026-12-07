'use client';

import { useState } from 'react';

/**
 * Two-step inline confirm. The Android WebView blocks window.confirm, so a
 * dialog here would silently do nothing on the app and the user would get no
 * feedback at all.
 */
export function ConfirmButton({
  label,
  question,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  onConfirm,
  className,
  disabled
}: {
  label: string;
  question: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  className?: string;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!armed) {
    return (
      <button type="button" className={className} disabled={disabled} onClick={() => setArmed(true)}>
        {label}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className="text-[10px] text-white/60">{question}</span>
      <button
        type="button"
        className={className}
        disabled={busy || disabled}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setArmed(false);
          }
        }}
      >
        {busy ? '…' : confirmLabel}
      </button>
      <button type="button" className="text-[10px] text-white/50 underline" onClick={() => setArmed(false)}>
        {cancelLabel}
      </button>
    </span>
  );
}
