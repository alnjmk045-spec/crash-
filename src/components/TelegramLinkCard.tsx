'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type Status = {
  botReady: boolean;
  botUsername: string;
  linked: boolean;
  telegramId: string | null;
  code: string | null;
  expiresAt: string | null;
};

/** Lets a user connect their platform account to the @FortressCare bot. */
export function TelegramLinkCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [deepLink, setDeepLink] = useState('');

  function load() {
    api<Status>('/api/telegram/link')
      .then(setStatus)
      .catch(() =>
        setStatus({ botReady: false, botUsername: 'Rewards0_bot', linked: false, telegramId: null, code: null, expiresAt: null })
      );
  }

  useEffect(load, []);

  async function generate() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ code: string; deepLink: string }>('/api/telegram/link', { method: 'POST' });
      setMsg(`كودك: ${r.code} — ابعت /link ${r.code} للبوت، أو اضغط الرابط.`);
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر إنشاء الكود');
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api('/api/telegram/link', { method: 'DELETE' });
      setMsg('تم فصل حساب تليجرام.');
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر الفصل');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel p-5">
      <h2 className="mb-1 font-semibold">بوت تليجرام</h2>
      <p className="muted mb-3 text-xs leading-relaxed">
        اربط حسابك ببوت <span className="text-gold-300">@{status?.botUsername || 'Rewards0_bot'}</span> عشان توصلك الإشعارات على تليجرام، وتقدر تشوف رصيدك بأمر <code>/balance</code>.
      </p>

      {!status ? (
        <div className="skeleton h-8 w-full" />
      ) : !status.botReady ? (
        <p className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-300">البوت لسه مش متفعل من الإدارة.</p>
      ) : status.linked ? (
        <div className="space-y-2">
          <p className="text-sm text-emerald-300">✅ مربوط — آيدي تليجرام: {status.telegramId}</p>
          <button onClick={unlink} disabled={busy} className="btn btn-ghost w-full text-xs">
            فصل الحساب
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <button onClick={generate} disabled={busy} className="btn btn-gold w-full text-sm">
            {busy ? 'جارٍ...' : 'إنشاء كود ربط'}
          </button>
          {status.code && (
            <p className="rounded-lg bg-white/[0.04] p-2 text-center text-sm">
              كودك: <span className="font-mono font-bold text-gold-300">{status.code}</span>
            </p>
          )}
          <p className="muted text-[11px]">
            بعدها افتح البوت وابعت <code>/link الكود</code>، أو{' '}
            <a
              href={deepLink || `https://t.me/${status?.botUsername || 'Rewards0_bot'}`}
              target="_blank"
              rel="noreferrer"
              className="text-gold-300 underline"
            >
              اضغط هنا لفتح البوت
            </a>
            .
          </p>
        </div>
      )}

      {msg && <p className="mt-2 rounded-lg bg-emerald-500/10 p-2 text-xs text-emerald-300">{msg}</p>}
      {err && <p className="mt-2 rounded-lg bg-red-500/10 p-2 text-xs text-red-300">{err}</p>}
    </div>
  );
}
