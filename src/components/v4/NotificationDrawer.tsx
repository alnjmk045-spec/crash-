'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ago } from '@/lib/client';
import { EmptyState } from './EmptyState';

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
};

const TYPE_LABEL: Record<string, { ar: string; en: string }> = {
  FOLLOW: { ar: 'متابعة', en: 'Follow' },
  COMMENT: { ar: 'تعليق', en: 'Comment' },
  LIKE: { ar: 'إعجاب', en: 'Like' },
  VIDEO_STATUS: { ar: 'حالة الفيديو', en: 'Video' },
  CAMPAIGN: { ar: 'حملة', en: 'Campaign' },
  EARNINGS: { ar: 'أرباح', en: 'Earnings' },
  POINTS: { ar: 'نقاط', en: 'Points' },
  SYSTEM: { ar: 'النظام', en: 'System' },
  SUPPORT: { ar: 'الدعم', en: 'Support' }
};

/**
 * FORTRESS V4 notification centre.
 *
 * A slide-over fed by the existing /api/notifications endpoint: real items,
 * real unread count, the same mark-as-read call the notifications page uses.
 */
export function NotificationDrawer({
  open,
  onClose,
  lang,
  onUnread
}: {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  onUnread?: (n: number) => void;
}) {
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ items: Notification[]; unread: number }>('/api/notifications')
      .then((r) => {
        setItems(r.items);
        setError(null);
        onUnread?.(r.unread);
      })
      .catch(() => {
        setItems([]);
        setError(lang === 'ar' ? 'تعذّر تحميل الإشعارات.' : 'Could not load notifications.');
      });
  }, [lang, onUnread]);

  useEffect(() => {
    if (!open) return;
    setItems(null);
    load();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  async function markAll() {
    setBusy(true);
    await api('/api/notifications', { method: 'POST', json: { all: true } }).catch(() => null);
    setItems((prev) => (prev ? prev.map((n) => ({ ...n, read: true })) : prev));
    onUnread?.(0);
    setBusy(false);
  }

  if (!open) return null;

  const unread = (items ?? []).filter((n) => !n.read).length;

  return (
    <>
      <div className="v4-scrim !z-[75]" onClick={onClose} role="presentation" />
      <aside
        className="v4-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'ar' ? 'مركز الإشعارات' : 'Notification centre'}
      >
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div>
            <p className="v4-eyebrow">{lang === 'ar' ? 'مركز الإشعارات' : 'Notification centre'}</p>
            <p className="mt-1.5 text-sm font-semibold text-white">
              {unread > 0
                ? lang === 'ar'
                  ? `${unread} غير مقروء`
                  : `${unread} unread`
                : lang === 'ar'
                  ? 'كل شيء مقروء'
                  : 'All caught up'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unread > 0 && (
              <button onClick={markAll} disabled={busy} className="v4-btn v4-btn--ghost !px-3 !py-1.5 !text-[11.5px]">
                {lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all read'}
              </button>
            )}
            <button onClick={onClose} className="v4-iconbtn !h-9 !w-9" aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-3">
          {items === null && (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="v4-skel h-[74px] w-full" />
              ))}
            </div>
          )}

          {items !== null && error && (
            <EmptyState
              compact
              title={error}
              description={lang === 'ar' ? 'تحقق من اتصالك وحاول مرة أخرى.' : 'Check your connection and try again.'}
              action={
                <button
                  type="button"
                  className="v4-btn v4-btn--ghost !px-4 !py-2"
                  onClick={() => {
                    setItems(null);
                    load();
                  }}
                >
                  {lang === 'ar' ? 'إعادة المحاولة' : 'Try again'}
                </button>
              }
            />
          )}

          {items !== null && !error && items.length === 0 && (
            <EmptyState
              compact
              title={lang === 'ar' ? 'لا إشعارات بعد' : 'No notifications yet'}
              description={
                lang === 'ar'
                  ? 'ستظهر هنا إشعارات النقاط والمتابعات والدعم عندما تحدث.'
                  : 'Points, follows and support updates will appear here as they happen.'
              }
            />
          )}

          {items !== null && !error && items.length > 0 && (
            <ul className="space-y-1.5">
              {items.map((n) => {
                const label = TYPE_LABEL[n.type] ?? { ar: 'تنبيه', en: 'Update' };
                const inner = (
                  <>
                    <div className="flex items-center gap-2">
                      {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold-300 shadow-[0_0_10px_rgba(212,175,55,0.9)]" />}
                      <p className={`min-w-0 flex-1 truncate text-[13px] ${n.read ? 'text-white/60' : 'font-semibold text-white'}`}>{n.title}</p>
                      <span className="shrink-0 text-[10px] text-white/25">{ago(n.createdAt)}</span>
                    </div>
                    {n.body ? <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-white/40">{n.body}</p> : null}
                    <p className="mt-1.5 text-[9.5px] font-bold uppercase tracking-[0.22em] text-gold-500/70">
                      {lang === 'ar' ? label.ar : label.en}
                    </p>
                  </>
                );
                return (
                  <li key={n.id}>
                    {n.link ? (
                      <Link
                        href={n.link}
                        onClick={onClose}
                        className="block rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 transition hover:border-gold-500/35 hover:bg-gold-500/[0.05]"
                      >
                        {inner}
                      </Link>
                    ) : (
                      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="border-t border-white/[0.07] p-3">
          <Link href="/notifications" onClick={onClose} className="v4-btn v4-btn--gold w-full !py-2.5">
            {lang === 'ar' ? 'كل الإشعارات' : 'All notifications'}
          </Link>
        </footer>
      </aside>
    </>
  );
}
