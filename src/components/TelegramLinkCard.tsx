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
      .then((next) => {
        setStatus(next);
        setDeepLink(!next.linked && next.code ? `https://t.me/${next.botUsername}?start=${next.code}` : '');
      })
      .catch(() => {
        setStatus({ botReady: false, botUsername: 'Rewards0_bot', linked: false, telegramId: null, code: null, expiresAt: null });
        setDeepLink('');
      });
  }

  useEffect(load, []);

  async function generate() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ code: string; deepLink: string }>('/api/telegram/link', { method: 'POST' });
      setDeepLink(r.deepLink);
      setMsg('تم إنشاء كود الربط. افتح البوت واضغط Start لإكمال الربط.');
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
      setDeepLink('');
      setMsg('تم فصل حساب تليجرام.');
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر الفصل');
    } finally {
      setBusy(false);
    }
  }

  const botUrl = deepLink || `https://t.me/${status?.botUsername || 'Rewards0_bot'}`;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-sky-400/20 bg-gradient-to-br from-[#10283a] via-[#111b2b] to-[#17151f] p-5 shadow-[0_18px_50px_rgba(0,0,0,.22)]">
      <div className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-sky-400/10 blur-3xl" />
      <div className="relative">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-300/25 bg-sky-400/10 text-2xl shadow-inner">
            ✈️
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-white">اربط تليجرام بـ FORTRESS</h2>
            <a href={`https://t.me/${status?.botUsername || 'Rewards0_bot'}`} target="_blank" rel="noreferrer" className="text-xs text-sky-300 hover:text-sky-200">
              @{status?.botUsername || 'Rewards0_bot'}
            </a>
          </div>
          <span className="rounded-full border border-sky-300/20 bg-sky-300/10 px-2.5 py-1 text-[10px] font-semibold text-sky-200">
            TELEGRAM
          </span>
        </div>

        <p className="mt-4 text-xs leading-6 text-white/65">
          استقبل تنبيهات حسابك وافتح خدمات FORTRESS من داخل تليجرام، من خلال ربط آمن بين الحسابين.
        </p>

        <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3">
          {!status ? (
            <div className="skeleton h-10 w-full" />
          ) : !status.botReady ? (
            <div className="flex items-center gap-2 text-xs text-amber-200">
              <span>●</span>
              <span>البوت غير مفعّل حاليًا من الإدارة.</span>
            </div>
          ) : status.linked ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-emerald-300">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/10">✓</span>
                <span className="font-semibold">حسابك متصل بنجاح</span>
              </div>
              <p className="text-xs text-white/45">معرّف تليجرام: <span className="font-mono text-white/70">{status.telegramId}</span></p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <a href={botUrl} target="_blank" rel="noreferrer" className="btn btn-gold flex-1 text-center text-sm">
                  فتح البوت
                </a>
                <button onClick={unlink} disabled={busy} className="btn btn-ghost flex-1 text-sm disabled:opacity-50">
                  {busy ? 'جارٍ الفصل...' : 'فصل الحساب'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-white/65">
                <span className="h-2 w-2 rounded-full bg-amber-300" />
                الحساب غير مربوط
              </div>
              {status.code && (
                <div className="rounded-lg border border-sky-300/15 bg-sky-300/[0.06] p-3 text-center">
                  <p className="text-[10px] text-white/45">كود الربط الحالي</p>
                  <p className="mt-1 font-mono text-xl font-bold tracking-[0.22em] text-sky-200">{status.code}</p>
                </div>
              )}
              <button onClick={generate} disabled={busy} className="btn btn-gold w-full text-sm disabled:opacity-50">
                {busy ? 'جارٍ إنشاء الكود...' : status.code ? 'إنشاء كود جديد' : 'إنشاء كود الربط'}
              </button>
              <a href={botUrl} target="_blank" rel="noreferrer" className="block w-full rounded-lg border border-sky-300/20 bg-sky-300/[0.07] px-3 py-2.5 text-center text-xs font-semibold text-sky-200 transition hover:bg-sky-300/[0.12]">
                فتح بوت FORTRESS على تليجرام
              </a>
              <p className="text-[11px] leading-5 text-white/45">
                افتح البوت واضغط Start، ثم أرسل الأمر <code className="rounded bg-white/10 px-1.5 py-0.5 text-sky-200">/link الكود</code> لإكمال الربط.
              </p>
            </div>
          )}
        </div>

        {msg && <p role="status" className="mt-3 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.08] p-2.5 text-xs text-emerald-200">{msg}</p>}
        {err && <p role="alert" className="mt-3 rounded-lg border border-red-400/15 bg-red-400/[0.08] p-2.5 text-xs text-red-200">{err}</p>}
      </div>
    </section>
  );
}
