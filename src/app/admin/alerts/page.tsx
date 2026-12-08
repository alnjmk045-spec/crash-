'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ago, ApiClientError } from '@/lib/client';
import { ICON } from '@/components/admin/nav';

type Alert = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
};

type Queues = {
  /** Absent for a staffer without payouts.review. */
  payouts?: number;
  tickets: number;
  reports: number;
  verifications: number;
  campaigns: number;
  drafts: number;
};

const TYPE_META: Record<string, { icon: string; label: string; tone: string }> = {
  EARNINGS: { icon: ICON.coins, label: 'سحب وأرباح', tone: 'text-amber-300 border-amber-400/30 bg-amber-400/10' },
  SUPPORT: { icon: ICON.ticket, label: 'الدعم', tone: 'text-sky-300 border-sky-400/30 bg-sky-400/10' },
  CAMPAIGN: { icon: ICON.megaphone, label: 'حملات', tone: 'text-violet-300 border-violet-400/30 bg-violet-400/10' },
  VIDEO_STATUS: { icon: ICON.video, label: 'فيديوهات', tone: 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10' },
  SYSTEM: { icon: ICON.bell, label: 'النظام', tone: 'text-white/70 border-white/15 bg-white/5' }
};

const QUEUE_CARDS: { key: keyof Queues; label: string; href: string; icon: string }[] = [
  { key: 'payouts', label: 'طلبات سحب معلّقة', href: '/admin/payouts', icon: ICON.coins },
  { key: 'tickets', label: 'تذاكر مفتوحة', href: '/admin/tickets', icon: ICON.ticket },
  { key: 'reports', label: 'بلاغات مفتوحة', href: '/admin/reports', icon: ICON.flag },
  { key: 'verifications', label: 'طلبات توثيق', href: '/admin/verifications', icon: ICON.badge },
  { key: 'campaigns', label: 'حملات للمراجعة', href: '/admin/campaigns', icon: ICON.megaphone },
  { key: 'drafts', label: 'بوستات للمراجعة', href: '/admin/videos?status=DRAFT', icon: ICON.video }
];

export default function AdminAlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [unread, setUnread] = useState(0);
  const [queues, setQueues] = useState<Queues | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function load() {
    api<{ alerts: Alert[]; unread: number; queues: Queues }>('/api/admin/alerts')
      .then((r) => {
        setAlerts(r.alerts);
        setUnread(r.unread);
        setQueues(r.queues);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل التنبيهات'))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function markAll() {
    await api('/api/admin/alerts', { method: 'POST', json: { all: true } }).catch(() => null);
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    setUnread(0);
  }

  async function markOne(id: string) {
    await api('/api/admin/alerts', { method: 'POST', json: { ids: [id] } }).catch(() => null);
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
    setUnread((u) => Math.max(0, u - 1));
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="heading text-2xl">مركز التنبيهات</h1>
          <p className="muted mt-1 text-sm">
            كل طلب سحب أو تذكرة أو بلاغ أو طلب توثيق يصل هنا فورًا، ويُرسل كذلك على تلجرام.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1 text-xs font-bold text-gold-200">
            {unread} غير مقروء
          </span>
          <button onClick={markAll} className="btn-ghost text-xs" disabled={unread === 0}>
            تعليم الكل كمقروء
          </button>
        </div>
      </header>

      {queues && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {QUEUE_CARDS.filter((card) => typeof queues[card.key] === 'number').map((card) => {
            const value = queues[card.key] as number;
            return (
              <Link
                key={card.key}
                href={card.href}
                className={`panel p-4 transition hover:border-gold-400/40 ${value > 0 ? 'border-amber-400/30' : ''}`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={card.icon} />
                </svg>
                <div className={`mt-1 font-display text-2xl font-bold ${value > 0 ? 'text-amber-300' : 'text-white/60'}`}>
                  {value}
                </div>
                <div className="mt-1 text-[11px] leading-tight text-white/45">{card.label}</div>
              </Link>
            );
          })}
        </div>
      )}

      {error && <div className="panel border-red-500/30 p-4 text-sm text-red-300">{error}</div>}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-20 w-full" />
          ))}
        </div>
      ) : alerts.length === 0 ? (
        <div className="panel p-10 text-center">
          <svg viewBox="0 0 24 24" className="mx-auto h-8 w-8 text-white/30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={ICON.shield} />
          </svg>
          <p className="mt-3 text-sm text-white/60">لا توجد تنبيهات بعد — كل شيء تحت السيطرة.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {alerts.map((a) => {
            const meta = TYPE_META[a.type] ?? TYPE_META.SYSTEM;
            return (
              <li
                key={a.id}
                className={`panel flex flex-wrap items-start gap-3 p-4 ${a.read ? 'opacity-60' : 'border-gold-400/25'}`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${meta.tone}`}>
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={meta.icon} />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">{a.title}</span>
                    {!a.read && <span className="h-2 w-2 rounded-full bg-gold-400" />}
                  </div>
                  {a.body && <p className="mt-1 text-xs leading-relaxed text-white/55">{a.body}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-white/35">
                    <span>{meta.label}</span>
                    <span>{ago(a.createdAt)}</span>
                    {a.link && (
                      <Link href={a.link} className="text-gold-300 hover:underline">
                        فتح
                      </Link>
                    )}
                  </div>
                </div>
                {!a.read && (
                  <button onClick={() => markOne(a.id)} className="btn-ghost text-[11px]">
                    مقروء
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
