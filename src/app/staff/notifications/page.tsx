'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { EmptyState } from '@/components/v4/EmptyState';

type Notice = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

const KIND_AR: Record<string, string> = {
  leave: 'إجازة',
  task: 'مهمة',
  warning: 'إنذار',
  review: 'مراجعة',
  chat: 'دردشة',
  system: 'نظام'
};

/**
 * /staff/notifications — staff notices only.
 *
 * A notice about a chat channel arrives with its body already removed if the
 * channel is no longer readable, so a notice cannot outlive the access that
 * produced it.
 */
export default function StaffNotificationsPage() {
  const [items, setItems] = useState<Notice[] | null>(null);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: Notice[]; unread: number }>('/api/staff/notifications');
      setItems(r.items);
      setUnread(r.unread);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAll() {
    await api('/api/staff/notifications', { method: 'POST', json: {} }).catch(() => null);
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="v4-eyebrow">التنبيهات</p>
          <p className="muted mt-1 text-xs">
            {unread > 0 ? `${unread} غير مقروء` : 'لا جديد غير مقروء'}
          </p>
        </div>
        {unread > 0 ? (
          <button onClick={markAll} className="btn-outline staff-tap !py-1.5 text-xs">
            تعليم الكل كمقروء
          </button>
        ) : null}
      </div>

      {items === null ? (
        <div className="skeleton h-24 w-full" />
      ) : items.length === 0 ? (
        <EmptyState title="لا تنبيهات" description="تنبيهات الإجازات والمهام والإنذارات والمراجعات تظهر هنا." />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li
              key={n.id}
              className={`panel p-3 ${n.readAt ? 'opacity-70' : 'border-gold-500/25'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-white/85">{n.title}</span>
                <span className="flex items-center gap-2">
                  <span className="chip">{KIND_AR[n.kind] ?? n.kind}</span>
                  <span className="v4-num text-[10.5px] text-white/45" dir="ltr">
                    {new Date(n.createdAt).toLocaleDateString('en-GB')}
                  </span>
                </span>
              </div>
              {n.body ? <p className="mt-1 text-[12px] text-white/50">{n.body}</p> : null}
              {n.href ? (
                <Link href={n.href} className="mt-1 inline-block text-[11.5px] text-gold-200/80 hover:text-gold-100">
                  فتح
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
