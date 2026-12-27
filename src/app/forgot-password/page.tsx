'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Logo } from '@/components/Logo';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [devLink, setDevLink] = useState('');
  // The way back in when mail cannot reach the member: the request becomes a
  // support ticket and an admin hands over a single-use reset link.
  const [supportOpen, setSupportOpen] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [note, setNote] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportSent, setSupportSent] = useState(false);
  const [supportError, setSupportError] = useState('');

  async function askSupport(e: React.FormEvent) {
    e.preventDefault();
    setSupportError('');
    setSupportBusy(true);
    try {
      await api('/api/auth/recovery-request', { method: 'POST', json: { identifier, note: note || undefined } });
      setSupportSent(true);
    } catch (err) {
      setSupportError(err instanceof ApiClientError ? err.message : 'تعذّر إرسال الطلب للدعم');
    } finally {
      setSupportBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const r = await api<{ sent: boolean; delivered: string; devLink?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        json: { email }
      });
      setSent(true);
      if (r.devLink) setDevLink(r.devLink);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إرسال الطلب');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-8">
      <Logo />
      <div className="panel mt-6 w-full p-6 sm:p-8">
        <h1 className="heading text-center">استعادة كلمة المرور</h1>
        <p className="muted mt-1 text-center">Reset your FORTRESS password</p>

        {sent ? (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-jade-500/15 text-3xl">📩</div>
            <p className="text-sm font-bold text-white">تم إرسال طلب الاستعادة</p>
            <p className="text-xs leading-relaxed text-white/55">
              لو الإيميل مسجّل عندنا، هيوصلك رابط لإعادة تعيين كلمة المرور. لو حسابك مربوط بتليجرام، الرابط هيوصلك على
              البوت فورًا. لو مفيش رسالة، تواصل مع الدعم.
            </p>
            {devLink && (
              <a href={devLink} className="block break-all rounded-xl border border-gold-500/30 bg-gold-500/10 p-3 text-[11px] text-gold-200">
                رابط تجريبي: {devLink}
              </a>
            )}
            <Link href="/login" className="btn-gold block w-full">
              رجوع لتسجيل الدخول
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="label">البريد الإلكتروني / Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
            )}

            <button type="submit" disabled={busy} className="btn-gold w-full">
              {busy ? 'جارٍ الإرسال…' : 'أرسل رابط الاستعادة'}
            </button>
          </form>
        )}

        <div className="mt-6 rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="text-xs font-bold text-white/80">مش قادر تستقبل رسالة على بريدك؟</p>
          <p className="mt-1 text-[11px] leading-relaxed text-white/50">
            ابعت طلب للدعم من هنا. الإدارة بتصدر رابط استعادة وتبعته لك على قناة تقدر تفتحها.
          </p>

          {supportSent ? (
            <p className="mt-3 rounded-lg border border-jade-500/30 bg-jade-500/10 px-3 py-2 text-[11px] text-jade-200">
              طلبك وصل للدعم. هتلاقي الرد في الرسائل على حسابك، أو على نفس القناة اللي بتتواصل بيها مع الدعم.
            </p>
          ) : supportOpen ? (
            <form onSubmit={askSupport} className="mt-3 space-y-2">
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="input"
                placeholder="بريدك أو اسم المستخدم"
                required
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="input"
                placeholder="ملاحظة (اختياري): رقم واتساب أو تليجرام توصلك عليه"
              />
              {supportError && (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-300">{supportError}</p>
              )}
              <button type="submit" disabled={supportBusy} className="btn btn-ghost w-full text-xs">
                {supportBusy ? 'جارٍ الإرسال…' : 'ابعت الطلب للدعم'}
              </button>
            </form>
          ) : (
            <button type="button" onClick={() => setSupportOpen(true)} className="btn btn-ghost mt-3 w-full text-xs">
              اطلب من الدعم
            </button>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-white/45">
          تفتكرت كلمة المرور؟{' '}
          <Link href="/login" className="font-semibold text-gold-300 hover:text-gold-200">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </div>
  );
}
