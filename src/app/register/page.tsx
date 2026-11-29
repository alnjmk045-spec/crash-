'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Logo } from '@/components/Logo';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', username: '', password: '', displayName: '' });
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Invite code arrives as ?ref=CODE from /join/[code]. Read it from the URL
  // rather than useSearchParams so this page stays statically renderable.
  const [ref, setRef] = useState('');

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('ref');
    if (code) setRef(code.trim().slice(0, 40));
  }, []);

  function set(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!accept) {
      setError('يجب الموافقة على الشروط وسياسة المحتوى أولًا.');
      return;
    }
    setBusy(true);
    try {
      await api('/api/auth/register', {
        method: 'POST',
        json: {
          email: form.email,
          username: form.username,
          password: form.password,
          displayName: form.displayName || form.username,
          ...(ref ? { ref } : {})
        }
      });
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إنشاء الحساب');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-8">
      <Logo />
      <div className="panel mt-6 w-full p-6 sm:p-8">
        <h1 className="heading text-center">إنشاء حساب</h1>
        <p className="muted mt-1 text-center">Create your FORTRESS account</p>

        {ref ? (
          <div className="mt-4 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-center text-xs text-gold-200">
            🎁 أنت مسجّل عبر رابط دعوة <span className="font-bold" dir="ltr">{ref}</span> — ستحصل على
            نقاط إضافية بعد إنشاء الحساب.
          </div>
        ) : null}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="label">الاسم الظاهر / Display name</label>
            <input
              value={form.displayName}
              onChange={(e) => set('displayName', e.target.value)}
              className="input"
              placeholder="اسمك"
              maxLength={40}
            />
          </div>
          <div>
            <label className="label">اسم المستخدم / Username</label>
            <input
              required
              value={form.username}
              onChange={(e) => set('username', e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
              className="input"
              placeholder="fortress_user"
              minLength={3}
              maxLength={24}
              dir="ltr"
            />
            <p className="mt-1 text-[10px] text-white/30">3–24 حرفًا إنجليزيًا أو رقمًا أو _</p>
          </div>
          <div>
            <label className="label">البريد الإلكتروني / Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              className="input"
              placeholder="you@example.com"
              dir="ltr"
            />
          </div>
          <div>
            <label className="label">كلمة المرور / Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
              className="input"
              placeholder="8 أحرف على الأقل"
            />
          </div>

          <label className="flex items-start gap-2 text-[11px] leading-relaxed text-white/55">
            <input
              type="checkbox"
              checked={accept}
              onChange={(e) => setAccept(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#d4af37]"
            />
            <span>
              أوافق على شروط الاستخدام وسياسة المحتوى، وأتعهد بعدم نشر محتوى مخالف أو مضلل. النقاط
              مكافآت داخلية وليست أموالًا.
            </span>
          </label>

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-gold w-full">
            {busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-white/45">
          لديك حساب بالفعل؟{' '}
          <Link href="/login" className="font-semibold text-gold-300 hover:text-gold-200">
            سجّل الدخول
          </Link>
        </p>
      </div>
    </div>
  );
}
