'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Logo } from '@/components/Logo';
import { CountrySelect } from '@/components/CountrySelect';
import { flagOf, getCountry } from '@/lib/countries';
import { POINTS_RULES } from '@/lib/points-rules';

type Geo = { detected: string | null; ip: string | null };

/** Arabic month names, January first, so the picker reads like the rest of the page. */
const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];
/** Newest first. 100 years back is more than anyone signing up needs. */
const YEARS = Array.from({ length: 101 }, (_, i) => new Date().getFullYear() - i);

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', username: '', password: '', displayName: '' });
  const [country, setCountry] = useState('');
  const [geo, setGeo] = useState<Geo>({ detected: null, ip: null });
  const [accept, setAccept] = useState(false);
  // Date of birth, picked as day / month / year in Arabic so the order is never
  // guessed from a browser locale. Sent to the server as YYYY-MM-DD.
  const [dobD, setDobD] = useState('');
  const [dobM, setDobM] = useState('');
  const [dobY, setDobY] = useState('');
  const dob = dobD && dobM && dobY ? `${dobY}-${dobM}-${dobD}` : '';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Invite code arrives as ?ref=CODE from /join/[code]. Read it from the URL
  // rather than useSearchParams so this page stays statically renderable.
  const [ref, setRef] = useState('');

  // Anonymous counter: someone opened the signup form. Nothing about them is stored.
  useEffect(() => {
    api('/api/metrics', { method: 'POST', json: { name: 'signup_start' } }).catch(() => null);
  }, []);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('ref');
    if (code) setRef(code.trim().slice(0, 40));
  }, []);

  // Ask the server which country this connection appears to come from and
  // preselect it. The member can still change it — the real country is stored
  // alongside, so a deliberate mismatch stays visible to admins.
  useEffect(() => {
    let alive = true;
    api<Geo>('/api/geo')
      .then((g) => {
        if (!alive) return;
        setGeo(g);
        if (g.detected) setCountry((c) => c || g.detected!);
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);

  function set(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  const [fields, setFields] = useState<Record<string, string>>({});

  /**
   * A visitor who presses the button with something missing gets nothing at all
   * from the browser when validation is suppressed or the field is off-screen.
   * Every requirement is checked here and named, in Arabic, next to the button
   * and under the field that needs it.
   */
  function validate() {
    const next: Record<string, string> = {};
    // The display name is optional — a blank one becomes the username — but a
    // one-letter one is rejected by the server, so catch it here.
    if (form.displayName.trim() && form.displayName.trim().length < 2) {
      next.displayName = 'الاسم الظاهر حرفان على الأقل.';
    }
    if (!form.username.trim()) next.username = 'اسم المستخدم مطلوب.';
    else if (form.username.trim().length < 3) next.username = 'اسم المستخدم 3 أحرف على الأقل.';
    if (!form.email.trim()) next.email = 'البريد الإلكتروني مطلوب.';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) next.email = 'صيغة البريد غير صحيحة.';
    if (!form.password) next.password = 'كلمة المرور مطلوبة.';
    else if (form.password.length < 8) next.password = 'كلمة المرور 8 أحرف على الأقل.';
    // 18+ rule, checked here so the member sees it next to the field instead of
    // waiting for the server. The server refuses the same case on its own.
    if (!dobD || !dobM || !dobY) next.dob = 'تاريخ الميلاد مطلوب: اليوم والشهر والسنة.';
    else {
      const birth = new Date(`${dob}T00:00:00Z`);
      const today = new Date();
      let age = today.getUTCFullYear() - birth.getUTCFullYear();
      const m = today.getUTCMonth() - birth.getUTCMonth();
      if (m < 0 || (m === 0 && today.getUTCDate() < birth.getUTCDate())) age -= 1;
      if (Number.isNaN(birth.getTime())) next.dob = 'تاريخ الميلاد غير صحيح.';
      else if (age < 18) next.dob = 'إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر.';
    }
    if (!accept) next.accept = 'يجب الموافقة على الشروط وسياسة المحتوى أولًا.';
    setFields(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!validate()) {
      setError('راجع الحقول المطلوبة بالأسفل.');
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
          dateOfBirth: dob,
          confirmAdult: true,
          ...(country ? { country } : {}),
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
        <p className="muted mt-1 text-center">أنشئ حسابك على FORTRESS</p>

        <p className="mt-3 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-center text-xs leading-relaxed text-gold-200">
          🎁 <span className="font-bold">{POINTS_RULES.SIGNUP_BONUS} نقطة ترحيبية</span> بتتضاف لرصيدك بمجرد إنشاء الحساب
        </p>

        {ref ? (
          <div className="mt-4 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-center text-xs text-gold-200">
            🎁 أنت مسجّل عبر رابط دعوة <span className="font-bold" dir="ltr">{ref}</span> — ستحصل على
            نقاط إضافية بعد إنشاء الحساب.
          </div>
        ) : null}

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          <div>
            <label className="label">
              الاسم الظاهر <span className="text-white/35">(اختياري)</span>
            </label>
            <input
              value={form.displayName}
              onChange={(e) => set('displayName', e.target.value)}
              className="input"
              placeholder="اسمك"
              maxLength={40}
            />
            <p className="mt-1 text-[11px] text-white/40">
              لو سيبتها فاضية، هنستخدم اسم المستخدم زي ما هو.
            </p>
            {fields.displayName && <p className="mt-1 text-[11px] font-semibold text-red-300">{fields.displayName}</p>}
          </div>
          <div>
            <label className="label">اسم المستخدم</label>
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
            {fields.username && <p className="mt-1 text-[11px] text-red-300">{fields.username}</p>}
          </div>
          <div>
            <label className="label">البريد الإلكتروني</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              className="input"
              placeholder="you@example.com"
              dir="ltr"
            />
            {fields.email && <p className="mt-1 text-[11px] text-red-300">{fields.email}</p>}
          </div>
          <div>
            <label className="label">كلمة المرور</label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
              className="input"
              placeholder="8 أحرف على الأقل"
            />
            {fields.password && <p className="mt-1 text-[11px] text-red-300">{fields.password}</p>}
          </div>

          <div>
            <label className="label">تاريخ الميلاد</label>
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="اليوم"
                value={dobD}
                onChange={(e) => setDobD(e.target.value)}
                className="input"
              >
                <option value="">اليوم</option>
                {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => (
                  <option key={d} value={d}>
                    {Number(d)}
                  </option>
                ))}
              </select>
              <select
                aria-label="الشهر"
                value={dobM}
                onChange={(e) => setDobM(e.target.value)}
                className="input"
              >
                <option value="">الشهر</option>
                {MONTHS_AR.map((name, i) => {
                  const m = String(i + 1).padStart(2, '0');
                  return (
                    <option key={m} value={m}>
                      {name}
                    </option>
                  );
                })}
              </select>
              <select
                aria-label="السنة"
                value={dobY}
                onChange={(e) => setDobY(e.target.value)}
                className="input"
              >
                <option value="">السنة</option>
                {YEARS.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-white/30">
              لازم يكون عمرك 18 عامًا أو أكثر لإنشاء حساب.
            </p>
            {fields.dob && <p className="mt-1 text-[11px] font-semibold text-red-300">{fields.dob}</p>}
          </div>

          <div>
            <label className="label">الدولة</label>
            <CountrySelect value={country} onChange={setCountry} detected={geo.detected} />
          </div>

          {geo.detected && (
            <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-white/45">
              <span className="text-base leading-none">{flagOf(geo.detected)}</span>
              <span>
                اتصالك يبدو من <span className="font-semibold text-gold-300">{getCountry(geo.detected)?.nameAr ?? geo.detected}</span>، وتقدر تغيّرها.
              </span>
            </p>
          )}

          <label className="flex items-start gap-2 text-[11px] leading-relaxed text-white/55">
            <input
              type="checkbox"
              checked={accept}
              onChange={(e) => setAccept(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#d4af37]"
            />
            <span>
              أؤكد أن عمري 18 عامًا أو أكثر، وأوافق على شروط الاستخدام وسياسة المحتوى، وأتعهد بعدم
              نشر محتوى مخالف أو مضلل. النقاط مكافآت داخلية تُستخدم في المنصة، والتحويل منها إلى أرباح
              بيتم من المحفظة وفق شروطها.
            </span>
          </label>
          {fields.accept && <p className="-mt-2 text-[11px] text-red-300">{fields.accept}</p>}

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
