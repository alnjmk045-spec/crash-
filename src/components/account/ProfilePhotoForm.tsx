'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { ImageUploader } from '@/components/ImageUploader';
import { t, type Lang } from '@/lib/account-settings';

type Me = {
  user: {
    username: string;
    profile: { displayName: string; avatarUrl: string | null; bannerUrl: string | null } | null;
  } | null;
};

/** Avatar and cover image. Both are uploaded through the existing ImageUploader and saved with PATCH /api/auth/me. */
export function ProfilePhotoForm({ lang }: { lang: Lang }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => {
        setAvatarUrl(r.user?.profile?.avatarUrl || '');
        setBannerUrl(r.user?.profile?.bannerUrl || '');
        setName(r.user?.profile?.displayName || r.user?.username || '');
      })
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر التحميل.', 'Could not load.')))
      .finally(() => setLoading(false));
  }, [lang]);

  async function save() {
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      await api('/api/auth/me', {
        method: 'PATCH',
        json: { avatarUrl: avatarUrl || null, bannerUrl: bannerUrl || null }
      });
      setMsg(t(lang, 'تم حفظ الصور.', 'Images saved.'));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر الحفظ.', 'Could not save.'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="skeleton h-64 w-full" />;

  return (
    <div className="panel space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <ImageUploader
          label={t(lang, 'الصورة الرمزية', 'Avatar')}
          hint={t(lang, 'صورة مربعة — بتظهر دائرية.', 'A square image, shown as a circle.')}
          value={avatarUrl}
          onChange={setAvatarUrl}
          width={512}
          height={512}
          shape="circle"
          name={name}
        />
        <ImageUploader
          label={t(lang, 'صورة الغلاف', 'Cover image')}
          hint={t(lang, 'صورة عريضة تظهر أعلى صفحتك.', 'A wide image shown at the top of your page.')}
          value={bannerUrl}
          onChange={setBannerUrl}
          width={1200}
          height={400}
          shape="banner"
        />
      </div>
      <div aria-live="polite" className="text-xs">
        {err ? <p className="text-red-300">{err}</p> : msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
      <button type="button" className="btn btn-gold" disabled={saving} onClick={save}>
        {saving ? t(lang, 'جارٍ الحفظ...', 'Saving...') : t(lang, 'حفظ الصور', 'Save images')}
      </button>
    </div>
  );
}
