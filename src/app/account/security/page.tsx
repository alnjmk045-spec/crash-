'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { ChangePasswordCard } from '@/components/ChangePasswordCard';
import { TwoFactorCard } from '@/components/TwoFactorCard';
import { VerifyEmailCard } from '@/components/VerifyEmailCard';
import { flagOf, countryName } from '@/lib/countries';

type Session = {
  id: string;
  userAgent: string | null;
  ipHash: string | null;
  ipMasked: string | null;
  country: string | null;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
  current: boolean;
};

const T = {
  ar: {
    title: 'الأمان والأجهزة',
    sub: 'راجع جلسات الدخول، واقطع أي جهاز لا تعرفه.',
    sessions: 'جلسات الدخول',
    devices: 'الأجهزة النشطة',
    history: 'سجل الدخول',
    current: 'هذا الجهاز',
    revoked: 'تم الإبطال',
    revoke: 'إبطال',
    revokeAll: 'إبطال كل الأجهزة الأخرى',
    revokeAllOk: 'تم إبطال كل الجلسات الأخرى.',
    revokeOk: 'تم إبطال الجلسة.',
    empty: 'لا توجد جلسات مسجّلة.',
    loginAttempts: 'محاولات الدخول الأخيرة',
    loginOk: 'ناجحة',
    loginFailed: 'فاشلة',
    noEvents: 'لا توجد محاولات مسجّلة بعد.',
    tapAgain: 'اضغط مرة أخرى للتأكيد',
    password: 'كلمة المرور',
    passwordNote: 'غيّر كلمة المرور دوريًا، ولا تشاركها مع أي شخص.',
    twofa: 'التحقق بخطوتين (2FA)',
    twofaNote: 'التحقق بخطوتين قيد التجهيز — سيتم تفعيله بعد إتمام التكامل الأمني.',
    privacy: 'الخصوصية',
    privacyNote: 'يمكنك التحكم في ظهور الملف الشخصي والنشاط من صفحة الإعدادات.',
    settings: 'فتح الإعدادات',
    lastSeen: 'آخر نشاط',
    started: 'بدأت',
    unknown: 'جهاز غير معروف',
    loading: 'جارٍ التحميل…',
    error: 'تعذّر تحميل الجلسات.',
    confirm: 'هل تريد إبطال هذه الجلسة؟'
  },
  en: {
    title: 'Security & devices',
    sub: 'Review sign-in sessions and cut off any device you do not recognise.',
    sessions: 'Sign-in sessions',
    devices: 'Active devices',
    history: 'Login history',
    current: 'This device',
    revoked: 'Revoked',
    revoke: 'Revoke',
    revokeAll: 'Revoke all other devices',
    revokeAllOk: 'All other sessions were revoked.',
    revokeOk: 'Session revoked.',
    empty: 'No sessions recorded yet.',
    loginAttempts: 'Recent sign-in attempts',
    loginOk: 'Success',
    loginFailed: 'Failed',
    noEvents: 'No attempts recorded yet.',
    tapAgain: 'Tap again to confirm',
    password: 'Password',
    passwordNote: 'Rotate your password regularly and never share it.',
    twofa: 'Two-factor authentication',
    twofaNote: '2FA is being wired up — it will switch on once the security integration is complete.',
    privacy: 'Privacy',
    privacyNote: 'Control profile and activity visibility from the settings page.',
    settings: 'Open settings',
    lastSeen: 'Last active',
    started: 'Started',
    unknown: 'Unknown device',
    loading: 'Loading…',
    error: 'Could not load sessions.',
    confirm: 'Revoke this session?'
  }
} as const;

function fmt(iso: string, lang: 'ar' | 'en') {
  try {
    return new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  } catch {
    return iso;
  }
}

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

type LoginEventItem = {
  id: string;
  ok: boolean;
  userAgent: string | null;
  ipMasked: string | null;
  country: string | null;
  createdAt: string;
};

export default function SecurityPage() {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [events, setEvents] = useState<LoginEventItem[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const l = document.documentElement.lang === 'en' ? 'en' : 'ar';
    setLang(l);
  }, []);

  const t = T[lang];

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const r = await api<{ sessions: Session[] }>('/api/account/sessions');
      setSessions(r.sessions ?? []);
      api<{ events: LoginEventItem[] }>('/api/account/login-history')
        .then((h) => setEvents(h.events ?? []))
        .catch(() => setEvents([]));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : T[lang].error);
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(id: string) {
    // Inline two-tap confirm: window.confirm is blocked inside the APK WebView.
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
      setMsg(t.revokeOk);
      await load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t.error);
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
      setMsg(t.revokeAllOk);
      await load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t.error);
    } finally {
      setBusy(null);
    }
  }

  const active = sessions.filter((s) => !s.revokedAt);
  const revoked = sessions.filter((s) => s.revokedAt);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <header className="mb-8">
        <p className="text-xs uppercase tracking-[0.25em] text-gold/70">FORTRESS</p>
        <h1 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">{t.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t.sub}</p>
      </header>

      {err ? (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {err}
        </div>
      ) : null}
      {msg ? (
        <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {msg}
        </div>
      ) : null}

      <section className="rounded-2xl border border-white/10 bg-panel p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">{t.devices}</h2>
            <p className="text-xs text-muted">
              {active.length} {lang === 'ar' ? 'جهاز نشط' : 'active'}
            </p>
          </div>
          <button
            type="button"
            onClick={revokeAll}
            disabled={busy !== null || active.length <= 1}
            className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-sm font-medium text-gold transition hover:bg-gold/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy === 'all' ? t.loading : t.revokeAll}
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-muted">{t.loading}</p>
        ) : active.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">{t.empty}</p>
        ) : (
          <ul className="space-y-3">
            {active.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium text-white">
                    {deviceLabel(s.userAgent, t.unknown)}
                    {s.current ? (
                      <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        {t.current}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted">
                    {s.country ? `${flagOf(s.country)} ${countryName(s.country, lang)} · ` : ''}
                    {s.ipMasked ? <span className="font-mono" dir="ltr">{s.ipMasked} · </span> : null}
                    {t.lastSeen}: {fmt(s.lastSeenAt, lang)}
                  </p>
                  <p className="truncate text-[11px] text-white/30">
                    {t.started}: {fmt(s.createdAt, lang)}
                  </p>
                </div>
                {s.current ? null : (
                  <button
                    type="button"
                    onClick={() => revoke(s.id)}
                    disabled={busy !== null}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-red-500/50 hover:text-red-300 disabled:opacity-40"
                  >
                    {busy === s.id ? t.loading : confirmId === s.id ? t.tapAgain : t.revoke}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6">
        <VerifyEmailCard />
      </div>

      <section className="mt-6 rounded-2xl border border-white/10 bg-panel p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-white">{t.password}</h2>
        <p className="mt-1 mb-4 text-sm text-muted">{t.passwordNote}</p>
        <ChangePasswordCard />
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <TwoFactorCard />
        <section className="rounded-2xl border border-white/10 bg-panel p-5">
          <h2 className="text-base font-semibold text-white">{t.privacy}</h2>
          <p className="mt-1 text-sm text-muted">{t.privacyNote}</p>
          <Link
            href="/settings"
            className="mt-3 inline-block rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-medium text-gold transition hover:bg-gold/10"
          >
            {t.settings}
          </Link>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-white/10 bg-panel p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-semibold text-white">{t.loginAttempts}</h2>
        {events.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">{t.noEvents}</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                <span className="min-w-0 truncate text-white/70">
                  {deviceLabel(e.userAgent, t.unknown)}
                  {e.country ? ` · ${flagOf(e.country)}` : ''}
                  {e.ipMasked ? <span className="font-mono" dir="ltr"> · {e.ipMasked}</span> : null}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-white/40">{fmt(e.createdAt, lang)}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] ${e.ok ? 'border-emerald-500/40 text-emerald-300' : 'border-red-500/40 text-red-300'}`}>
                    {e.ok ? t.loginOk : t.loginFailed}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {revoked.length > 0 ? (
        <section className="mt-6 rounded-2xl border border-white/10 bg-panel p-5 sm:p-6">
          <h2 className="mb-3 text-lg font-semibold text-white">{t.history}</h2>
          <ul className="divide-y divide-white/5">
            {revoked.slice(0, 12).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                <span className="truncate text-white/50">
                  {deviceLabel(s.userAgent, t.unknown)} · {fmt(s.createdAt, lang)}
                </span>
                <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-white/35">
                  {t.revoked}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
