'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Avatar } from '@/components/Avatar';
import { ImageUploader } from '@/components/ImageUploader';
import { TelegramLinkCard } from '@/components/TelegramLinkCard';
import DailyReminderCard from '@/components/DailyReminderCard';
import { ChangePasswordCard } from '@/components/ChangePasswordCard';
import { AccessibilityCard } from '@/components/AccessibilityCard';
import { TwoFactorCard } from '@/components/TwoFactorCard';
import { VerificationCard } from '@/components/VerificationCard';
import { CountrySelect } from '@/components/CountrySelect';
import { flagOf, getCountry } from '@/lib/countries';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';

type Me = {
  user: {
    id: string;
    username: string;
    email: string;
    role: string;
    pointsBalance: number;
    profile: {
      displayName: string;
      bio: string | null;
      avatarUrl: string | null;
      bannerUrl: string | null;
      country: string | null;
      language: string;
      website: string | null;
      followersVisible?: boolean;
      showOnLeaderboard?: boolean;
    } | null;
  } | null;
};

export default function SettingsClient() {
  const [me, setMe] = useState<Me['user']>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [website, setWebsite] = useState('');
  const [country, setCountry] = useState('');
  const [followersVisible, setFollowersVisible] = useState(true);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const [geo, setGeo] = useState<{ detected: string | null; ip: string | null }>({ detected: null, ip: null });

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => {
        setMe(r.user);
        const p = r.user?.profile;
        if (p) {
          setDisplayName(p.displayName || '');
          setBio(p.bio || '');
          setAvatarUrl(p.avatarUrl || '');
          setBannerUrl(p.bannerUrl || '');
          setWebsite(p.website || '');
          setCountry(p.country || '');
          setFollowersVisible(p.followersVisible ?? true);
          setShowOnLeaderboard(p.showOnLeaderboard ?? true);
        }
      })
      .catch(() => setErr('تعذّر تحميل الإعدادات'))
      .finally(() => setLoading(false));
  }, []);

  // Deep links from the app (e.g. the reminder banner's /settings#telegram) have
  // to scroll after the session loads, because this page renders its cards late.
  useEffect(() => {
    if (loading) return;
    const id = window.location.hash.replace('#', '');
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, [loading]);

  // Country the connection actually comes from — shown next to the picker so a
  // member can see the difference between what they declared and reality.
  useEffect(() => {
    api<{ detected: string | null; ip: string | null }>('/api/geo')
      .then(setGeo)
      .catch(() => null);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await api('/api/auth/me', {
        method: 'PATCH',
        json: {
          displayName,
          bio,
          avatarUrl: avatarUrl || null,
          bannerUrl: bannerUrl || null,
          website: website || null,
          country: country || null,
          followersVisible,
          showOnLeaderboard
        }
      });
      setMsg('تم حفظ التغييرات.');
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : 'تعذّر الحفظ');
    } finally {
      setSaving(false);
    }
  }

  function setLang(lang: 'ar' | 'en') {
    document.cookie = `fortress_lang=${lang}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
  }

  if (loading) return <main className="container-fx py-16"><div className="skeleton h-40 w-full" /></main>;
  if (!me) return <main className="container-fx py-16 text-center"><p className="muted">يجب تسجيل الدخول للوصول إلى الإعدادات.</p></main>;

  return (
    <main className="container-fx py-8">
      <h1 className="heading text-2xl sm:text-3xl">الإعدادات</h1>
      <p className="muted mt-1 text-sm">إدارة ملفك الشخصي وتفضيلاتك.</p>

      {(msg || err) && (
        <p className={`mt-4 rounded-lg p-3 text-sm ${err ? 'bg-red-500/10 text-red-300' : 'bg-emerald-500/10 text-emerald-300'}`}>
          {err || msg}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <form onSubmit={save} className="panel space-y-4 p-5">
          <h2 className="font-semibold">الملف الشخصي</h2>
          <div>
            <label className="label">الاسم الظاهر</label>
            <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} minLength={2} maxLength={50} required />
          </div>
          <div>
            <label className="label">نبذة</label>
            <textarea className="input min-h-24" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUploader
              label="الصورة الرمزية"
              hint="صورة مربعة — هتظهر دائرية. من معرض صورك أو الكاميرا."
              value={avatarUrl}
              onChange={setAvatarUrl}
              width={512}
              height={512}
              shape="circle"
              name={displayName || me.username}
            />
            <ImageUploader
              label="صورة الغلاف"
              hint="صورة عريضة تظهر أعلى صفحتك."
              value={bannerUrl}
              onChange={setBannerUrl}
              width={1200}
              height={400}
              shape="banner"
            />
            <div>
              <label className="label">الموقع الإلكتروني</label>
              <input className="input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." />
            </div>
            <div>
              <label className="label">الدولة</label>
              <CountrySelect value={country} onChange={setCountry} detected={geo.detected} />
              {geo.detected ? (
                <p className="mt-1.5 text-[11px] text-white/40">
                  دولة اتصالك الحالية: {flagOf(geo.detected)} {getCountry(geo.detected)?.nameAr ?? geo.detected}
                  {geo.ip ? <span className="font-mono" dir="ltr"> · {geo.ip}</span> : null}
                </p>
              ) : null}
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">إظهار قائمة المتابعين</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-white/40">
                  {followersVisible
                    ? 'مفتوح — أي حد يقدر يشوف مين بيتابعك.'
                    : 'مقفول — قائمة المتابعين ظاهرة لك بس.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={followersVisible}
                onClick={() => setFollowersVisible((v) => !v)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                  followersVisible ? 'bg-emerald-500/80' : 'bg-white/15'
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    followersVisible ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
            {/* Leaderboards are disabled per the owner's decision (see lib/feature-flags). */}
            {LEADERBOARD_ENABLED && (
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
              <div>
                <p className="text-sm font-semibold text-white">الظهور في لوحات المتصدرين</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-white/40">
                  {showOnLeaderboard
                    ? 'مفتوح — اسم المستخدم بتاعك ممكن يظهر في الترتيب العام.'
                    : 'مقفول — مش هتظهر في أي لوحة متصدرين عامة.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showOnLeaderboard}
                onClick={() => setShowOnLeaderboard((v) => !v)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                  showOnLeaderboard ? 'bg-emerald-500/80' : 'bg-white/15'
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    showOnLeaderboard ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
            )}
          </div>
          <button className="btn btn-gold" disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</button>
        </form>

        <div className="space-y-4">
          <div className="panel p-5">
            <h2 className="mb-3 font-semibold">الحساب</h2>
            <div className="flex items-center gap-3">
              <Avatar src={me.profile?.avatarUrl} name={me.profile?.displayName || me.username} size={48} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{me.profile?.displayName || me.username}</p>
                <p className="muted truncate text-xs">@{me.username}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="muted">البريد</dt><dd className="truncate">{me.email}</dd></div>
              <div className="flex justify-between"><dt className="muted">الدور</dt><dd>{me.role}</dd></div>
              <div className="flex justify-between"><dt className="muted">النقاط</dt><dd className="gold-text font-semibold">{me.pointsBalance}</dd></div>
            </dl>
          </div>

          <VerificationCard />

          <div id="telegram">
            <TelegramLinkCard />
          </div>
          <div id="reminder">
            <DailyReminderCard />
          </div>

          <ChangePasswordCard />
          <TwoFactorCard />

          <AccessibilityCard />

          <div className="panel p-5">
            <h2 className="mb-3 font-semibold">اللغة</h2>
            <div className="flex gap-2">
              <button onClick={() => setLang('ar')} className="btn btn-ghost flex-1">العربية</button>
              <button onClick={() => setLang('en')} className="btn btn-ghost flex-1">English</button>
            </div>
          </div>

          <div className="panel p-5">
            <h2 className="mb-2 font-semibold">الأمان</h2>
            <ul className="muted space-y-2 text-xs leading-relaxed">
              <li>• الجلسات محمية بكوكيز httpOnly موقّعة (JWT) ولا يمكن قراءتها من جافاسكربت.</li>
              <li>• كلمات المرور مخزّنة بتشفير bcrypt ولا تُحفظ كنص صريح.</li>
              <li>• استعادة كلمة المرور متاحة عبر رابط مؤقت (ساعة واحدة) يوصل على تليجرام لو الحساب مربوط، والتغيير من هنا متاح دائمًا.</li>
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
