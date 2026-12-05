import type { ReactNode } from 'react';

export type LiveConnectionStatus = 'connected' | 'paused' | 'reconnecting' | 'offline' | 'error';

const STATUS_STYLES: Record<LiveConnectionStatus, { label: string; dot: string; text: string; ring: string }> = {
  connected: { label: 'متصل مباشر', dot: 'bg-emerald-400', text: 'text-emerald-200', ring: 'border-emerald-400/20 bg-emerald-400/[0.06]' },
  paused: { label: 'متوقف مؤقتًا', dot: 'bg-amber-300', text: 'text-amber-100', ring: 'border-amber-300/20 bg-amber-300/[0.06]' },
  reconnecting: { label: 'إعادة الاتصال', dot: 'bg-amber-300 animate-pulse', text: 'text-amber-100', ring: 'border-amber-300/20 bg-amber-300/[0.06]' },
  offline: { label: 'غير متصل', dot: 'bg-white/35', text: 'text-white/55', ring: 'border-white/10 bg-white/[0.03]' },
  error: { label: 'خطأ في الاتصال', dot: 'bg-red-400', text: 'text-red-200', ring: 'border-red-400/20 bg-red-400/[0.06]' }
};

export function LiveStatusIndicator({
  status,
  label,
  detail,
  icon
}: {
  status: LiveConnectionStatus;
  label?: string;
  detail?: string;
  icon?: ReactNode;
}) {
  const style = STATUS_STYLES[status];

  return (
    <div className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 ${style.ring}`} role="status">
      {icon}
      <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
      <span className={`text-[11px] font-semibold ${style.text}`}>{label ?? style.label}</span>
      {detail && <span className="hidden text-[10px] text-white/35 sm:inline">{detail}</span>}
    </div>
  );
}
