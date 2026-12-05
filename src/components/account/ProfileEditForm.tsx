'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { CountrySelect } from '@/components/CountrySelect';
import { t, type Lang } from '@/lib/account-settings';

type Me = {
  user: {
    username: string;
    email: string;
    profile: { displayName: string; bio: string | null; website: string | null; country: string | null } | null;
  } | null;
};

/** Display name, bio, website and country. Writes through the existing PATCH /api/auth/me. */
export function ProfileEditForm({ lang }: { lang: Lang }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [me, setMe] = useState<Me['user']>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [website, setWebsite] = useState('');
  const [country, setCountry] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => {
        setMe(r.user);
        const p = r.user?.profile;
        setDisplayName(p?.displayName || '');
        setBio(p?.bio || '');
        setWebsite(p?.website || '');
        setCountry(p?.country || '');
      })
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر التحميل.', 'Could not load.')))
      .finally(() => setLoading(false));
  }, [lang]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      await api('/api/auth/me', {
        method: 'PATCH',
        json: {
          displayName,
          bio,
          website: website.trim() || null,
          country: country || null
        }
      });
      setMsg(t(lang, 'تم حفظ البيانات.', 'Details saved.'));
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : t(lang, 'تعذّر الحفظ.', 'Could not save.'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="skeleton h-64 w-full" />;
  if (!me) return <p className="text-sm text-red-300">{t(lang, 'لازم تسجل دخول.', 'Please sign in.')}</p>;

  return (
    <form onSubmit={save} className="panel space-y-4 p-5">
      <div>
        <label className="label" htmlFor="displayName">
          {t(lang, 'الاسم الظاهر', 'Display name')}
        </label>
        <input
          id="displayName"
          className="input"
          value={displayName}
          minLength={2}
          maxLength={50}
          required
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <p className="mt-1 text-[11px] text-white/40">
          {t(lang, 'ده الاسم اللي بيظهر للناس. اسم المستخدم @', 'This is the name people see. Your handle @')}
          {me.username}
          {t(lang, ' مش بيتغير من هنا.', ' cannot be changed here.')}
        </p>
      </div>
      <div>
        <label className="label" htmlFor="bio">
          {t(lang, 'نبذة', 'Bio')}
        </label>
        <textarea
          id="bio"
          className="input min-h-24"
          maxLength={300}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
        <p className="mt-1 text-[11px] text-white/40">{bio.length}/300</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="website">
            {t(lang, 'الموقع الإلكتروني', 'Website')}
          </label>
          <input
            id="website"
            className="input"
            value={website}
            placeholder="https://..."
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>
        <div>
          <label className="label">{t(lang, 'الدولة', 'Country')}</label>
          <CountrySelect value={country} onChange={setCountry} detected={null} />
        </div>
      </div>
      <div aria-live="polite" className="text-xs">
        {err ? <p className="text-red-300">{err}</p> : msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
      <button className="btn btn-gold" disabled={saving}>
        {saving ? t(lang, 'جارٍ الحفظ...', 'Saving...') : t(lang, 'حفظ التغييرات', 'Save changes')}
      </button>
    </form>
  );
}
