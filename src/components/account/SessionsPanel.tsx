'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { t, type Lang } from '@/lib/account-settings';

type Session = {
  id: string;
  userAgent: string | null;
  ipMasked: string | null;
  country: string | null;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
  current: boolean;
};

type LoginEventItem = {
  id: string;
  ok: boolean;
  userAgent: string | null;
  ipMasked: string | null;
  country: string | null;
  createdAt: string;
};

function deviceLabel(ua: string | null, fallback: string) {
  if (!ua) return fallback;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : /Firefox\//.test(ua)
            ? 'Firefox'
            : 'Browser';
  const os = /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return os ? `${browser} · ${os}` : browser;
}

function fmt(iso: string, lang: Lang, timezone: string) {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Live sign-in sessions and the recent sign-in attempts, with a real revoke.
 * `mode` only changes how much of the data is shown — the data and the actions
 * are the same everywhere, so /account/security, /devices and /sessions can
 * never disagree.
 */
export function SessionsPanel({
  lang,
  timezone,
  mode = 'full'
}: {
  lang: Lang;
  timezone: string;
  mode?: 'full' | 'devices' | 'sessions';
}) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [events, setEvents] = useState<LoginEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const r = await api<{ sessions: Session[] }>('/api/account/sessions');
      setSessions(r.sessions ?? []);
      if (mode === 'full') {
        api<{ events: LoginEventItem[] }>('/api/account/login-history')
          .then((h) => setEvents(h.events ?? []))
          .catch(() => setEvents([]));
      }
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر تحميل الجلسات.', 'Could not load sessions.'));
    } finally {
      setLoading(false);
    }
  }, [lang, mode]);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(id: string) {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setConfirmId(null);
    setBusy(id);
    setErr('');
    setMsg('');
    try {
      await api(`/api/account/sessions/${id}`, { method: 'DELETE' });
      setMsg(t(lang, 'تم إبطال الجلسة.', 'Session revoked.'));
      await load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر الإبطال.', 'Could not revoke.'));
    } finally {
      setBusy(null);
    }
  }

  async function revokeAll() {
    setBusy('all');
    setErr('');
    setMsg('');
    try {
      await api('/api/account/sessions', { method: 'POST' });
      setMsg(t(lang, 'تم إبطال كل الجلسات التانية.', 'All other sessions revoked.'));
      await load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر الإبطال.', 'Could not revoke.'));
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <div className="skeleton h-40 w-full" />;

  const active = sessions.filter((s) => !s.revokedAt);

  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-gold-200">
            {mode === 'devices'
              ? t(lang, 'الأجهزة النشطة', 'Active devices')
              : t(lang, 'جلسات الدخول', 'Sign-in sessions')}
          </h2>
          {active.length > 1 ? (
            <button type="button" className="btn-outline text-xs" disabled={busy === 'all'} onClick={revokeAll}>
              {t(lang, 'إبطال كل الأجهزة التانية', 'Revoke all other devices')}
            </button>
          ) : null}
        </div>
        {active.length === 0 ? (
          <p className="mt-3 text-xs text-white/45">{t(lang, 'مفيش جلسات مسجّلة.', 'No sessions recorded yet.')}</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.07]">
            {active.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-white/85">
                    {deviceLabel(s.userAgent, t(lang, 'جهاز غير معروف', 'Unknown device'))}
                    {s.current ? (
                      <span className="ms-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        {t(lang, 'هذا الجهاز', 'This device')}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/40">
                    {s.country ? `${s.country} · ` : ''}
                    {s.ipMasked ? <span className="font-mono" dir="ltr">{s.ipMasked} · </span> : null}
                    {t(lang, 'آخر نشاط', 'Last active')} {fmt(s.lastSeenAt, lang, timezone)}
                  </p>
                </div>
                {s.current ? null : (
                  <button
                    type="button"
                    className="btn-outline text-xs"
                    disabled={busy === s.id}
                    onClick={() => revoke(s.id)}
                  >
                    {confirmId === s.id ? t(lang, 'اضغط تاني للتأكيد', 'Tap again to confirm') : t(lang, 'إبطال', 'Revoke')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {mode === 'full' ? (
        <div className="panel p-5">
          <h2 className="text-sm font-semibold text-gold-200">{t(lang, 'محاولات الدخول الأخيرة', 'Recent sign-in attempts')}</h2>
          {events.length === 0 ? (
            <p className="mt-3 text-xs text-white/45">{t(lang, 'مفيش محاولات مسجّلة بعد.', 'No attempts recorded yet.')}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {events.slice(0, 10).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 text-xs">
                  <span className={e.ok ? 'text-emerald-300' : 'text-red-300'}>
                    {e.ok ? t(lang, 'ناجحة', 'Success') : t(lang, 'فاشلة', 'Failed')}
                  </span>
                  <span className="truncate text-white/45">
                    {deviceLabel(e.userAgent, t(lang, 'جهاز غير معروف', 'Unknown device'))}
                    {e.country ? ` · ${e.country}` : ''}
                  </span>
                  <span className="shrink-0 text-white/35">{fmt(e.createdAt, lang, timezone)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <div aria-live="polite" className="text-xs">
        {err ? <p className="text-red-300">{err}</p> : msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
    </div>
  );
}
