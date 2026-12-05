'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { LANGUAGES, TIMEZONES, t, timezoneOffsetLabel, type Lang } from '@/lib/account-settings';

type Locale = { language: Lang; timezone: string; offset: string };

/**
 * Language and time zone. The language switch writes the cookie the whole site
 * reads, and the time zone is what every timestamp on the account pages uses.
 */
export function LocaleForm({ lang, mode }: { lang: Lang; mode: 'language' | 'timezone' | 'both' }) {
  const [value, setValue] = useState<Locale | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api<{ locale: Locale }>('/api/account/locale')
      .then((r) => setValue(r.locale))
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر التحميل.', 'Could not load.')))
      .finally(() => setLoading(false));
  }, [lang]);

  async function save(patch: Partial<Pick<Locale, 'language' | 'timezone'>>, reload = false) {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ locale: Locale }>('/api/account/locale', { method: 'PATCH', json: patch });
      setValue(r.locale);
      setMsg(t(lang, 'تم الحفظ.', 'Saved.'));
      if (reload) window.location.reload();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر الحفظ.', 'Could not save.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="skeleton h-32 w-full" />;
  if (!value) return <p className="text-sm text-red-300">{err || t(lang, 'مفيش بيانات.', 'No data.')}</p>;

  return (
    <div className="space-y-4">
      {mode !== 'timezone' ? (
        <div className="panel p-5">
          <h2 className="mb-1 text-sm font-semibold text-gold-200">{t(lang, 'لغة الواجهة', 'Interface language')}</h2>
          <p className="mb-3 text-[11px] text-white/40">
            {t(lang, 'التغيير بيسري على طول بعد إعادة تحميل الصفحة.', 'Takes effect immediately after the page reloads.')}
          </p>
          <div className="flex gap-2">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                disabled={busy}
                aria-pressed={value.language === l.code}
                onClick={() => save({ language: l.code }, true)}
                className={`btn flex-1 ${value.language === l.code ? 'btn-gold' : 'btn-ghost'}`}
              >
                {lang === 'ar' ? l.labelAr : l.labelEn}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {mode !== 'language' ? (
        <div className="panel p-5">
          <h2 className="mb-1 text-sm font-semibold text-gold-200">{t(lang, 'المنطقة الزمنية', 'Time zone')}</h2>
          <p className="mb-3 text-[11px] text-white/40">
            {t(
              lang,
              'كل التواريخ في صفحات حسابك بتتعرض بالمنطقة دي. الوقت الحالي عندك: ',
              'Every timestamp on your account pages uses this zone. Your current time: '
            )}
            <span className="font-mono" dir="ltr">
              {value.offset}
            </span>
          </p>
          <label className="label" htmlFor="tz">
            {t(lang, 'اختار منطقتك', 'Choose your zone')}
          </label>
          <select
            id="tz"
            className="input"
            value={value.timezone}
            disabled={busy}
            onChange={(e) => save({ timezone: e.target.value })}
          >
            {TIMEZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {(lang === 'ar' ? z.labelAr : z.labelEn) + ` — ${z.id} (${timezoneOffsetLabel(z.id)})`}
              </option>
            ))}
            {TIMEZONES.some((z) => z.id === value.timezone) ? null : (
              <option value={value.timezone}>{value.timezone}</option>
            )}
          </select>
        </div>
      ) : null}

      <div aria-live="polite" className="text-xs">
        {err ? <p className="text-red-300">{err}</p> : msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
    </div>
  );
}
