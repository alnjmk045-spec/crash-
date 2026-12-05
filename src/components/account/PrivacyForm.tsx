'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { ToggleRow } from './ToggleRow';
import { t, type Lang, type PrivacySettings } from '@/lib/account-settings';

/**
 * Every switch here is enforced somewhere real: the followers list on
 * /u/<handle>, the DM route, the public profile page and search results.
 */
export function PrivacyForm({ lang }: { lang: Lang }) {
  const [values, setValues] = useState<PrivacySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api<{ privacy: PrivacySettings }>('/api/account/privacy')
      .then((r) => setValues(r.privacy))
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر تحميل الخصوصية.', 'Could not load privacy settings.')))
      .finally(() => setLoading(false));
  }, [lang]);

  async function update(key: keyof PrivacySettings, next: boolean) {
    if (!values) return;
    const before = values;
    setValues({ ...values, [key]: next });
    setBusy(key);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ privacy: PrivacySettings }>('/api/account/privacy', {
        method: 'PATCH',
        json: { [key]: next }
      });
      setValues(r.privacy);
      setMsg(t(lang, 'تم الحفظ.', 'Saved.'));
    } catch (e) {
      setValues(before);
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر الحفظ.', 'Could not save.'));
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <div className="skeleton h-40 w-full" />;
  if (!values) return <p className="text-sm text-red-300">{err || t(lang, 'مفيش بيانات.', 'No data.')}</p>;

  return (
    <div className="panel p-5">
      <ToggleRow
        title={t(lang, 'إظهار قائمة المتابعين', 'Show my followers list')}
        hint={t(lang, 'مقفول = قائمة متابعينك تظهر لك بس على صفحتك.', 'Off = only you can see who follows you on your page.')}
        checked={values.followersVisible}
        disabled={busy === 'followersVisible'}
        onChange={(v) => update('followersVisible', v)}
      />
      <ToggleRow
        title={t(lang, 'استقبال الرسائل من الأعضاء', 'Allow messages from members')}
        hint={t(lang, 'مقفول = محدش يقدر يبدأ محادثة معاك.', 'Off = nobody can start a chat with you.')}
        checked={values.dmEnabled}
        disabled={busy === 'dmEnabled'}
        onChange={(v) => update('dmEnabled', v)}
      />
      <ToggleRow
        title={t(lang, 'صفحتي الشخصية متاحة للعامة', 'Public profile page')}
        hint={t(lang, 'مقفول = صفحتك بتقول "حساب خاص" لأي حد غيرك.', 'Off = your page answers "private account" to everyone but you.')}
        checked={values.profileVisible}
        disabled={busy === 'profileVisible'}
        onChange={(v) => update('profileVisible', v)}
      />
      <ToggleRow
        title={t(lang, 'الظهور في نتائج البحث', 'Appear in search')}
        hint={t(lang, 'مقفول = اسمك مش هيظهر في بحث المنصة.', 'Off = your name never appears in platform search.')}
        checked={values.searchVisible}
        disabled={busy === 'searchVisible'}
        onChange={(v) => update('searchVisible', v)}
      />
      <div aria-live="polite" className="mt-3 text-xs">
        {err ? <p className="text-red-300">{err}</p> : msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
    </div>
  );
}
