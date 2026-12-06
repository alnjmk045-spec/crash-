'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { api, ago, ApiClientError } from '@/lib/client';
import { NotifyEnableCard } from '@/components/NotifyEnableCard';

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
};

const TYPE_AR: Record<string, string> = {
  FOLLOW: 'متابعة',
  COMMENT: 'تعليق',
  LIKE: 'إعجاب',
  VIDEO_STATUS: 'حالة الفيديو',
  CAMPAIGN: 'حملة إعلانية',
  EARNINGS: 'أرباح',
  POINTS: 'نقاط',
  SYSTEM: 'النظام',
  SUPPORT: 'الدعم'
};

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function load() {
    api<{ items: Notification[]; unread: number }>('/api/notifications')
      .then((r) => {
        setItems(r.items);
        setUnread(r.unread);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الإشعارات'))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function markAll() {
    await api('/api/notifications', { method: 'POST', json: { all: true } }).catch(() => null);
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
  }

  async function markOne(id: string) {
    await api('/api/notifications', { method: 'POST', json: { ids: [id] } }).catch(() => null);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
  }

  return (
    <main className="container-fx py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="heading text-2xl sm:text-3xl">الإشعارات</h1>
          <p className="muted mt-1 text-sm">{unread > 0 ? `${unread} إشعار غير مقروء` : 'كل شيء مقروء'}</p>
        </div>
        {unread > 0 && (
          <button onClick={markAll} className="btn btn-ghost text-sm">تعليم الكل كمقروء</button>
        )}
      </div>

      <NotifyEnableCard />

      {loading && <div className="skeleton h-24 w-full" />}
      {error && <p className="text-red-300">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <div className="panel p-10 text-center">
          <p className="muted">لا توجد إشعارات بعد.</p>
        </div>
      )}

      <ul className="space-y-2">
        {items.map((n) => {
          const inner = (
            <div className={`panel flex items-start gap-3 p-4 transition ${n.read ? 'opacity-70' : 'border-gold-500/40'}`}>
              <span className="chip-gold shrink-0 text-xs">{TYPE_AR[n.type] || n.type}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{n.title}</p>
                {n.body && <p className="muted mt-1 text-sm">{n.body}</p>}
                <p className="muted mt-1 text-xs">{ago(n.createdAt)}</p>
              </div>
              {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-gold-500" />}
            </div>
          );
          return (
            <li key={n.id} onClick={() => !n.read && markOne(n.id)}>
              {n.link ? <Link href={n.link}>{inner}</Link> : inner}
            </li>
          );
        })}
      </ul>
      <AdsterraNativeBanner className="mt-4" />
    </main>
  );
}
