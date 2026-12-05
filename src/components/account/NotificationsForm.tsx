'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { ToggleRow } from './ToggleRow';
import { t, type Lang, type NotificationSettings } from '@/lib/account-settings';

/** Channels and categories. Account-critical notices (security, support) always arrive. */
export function NotificationsForm({ lang }: { lang: Lang }) {
  const [values, setValues] = useState<NotificationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api<{ notifications: NotificationSettings }>('/api/account/notifications')
      .then((r) => setValues(r.notifications))
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر التحميل.', 'Could not load.')))
      .finally(() => setLoading(false));
  }, [lang]);

  async function update(key: keyof NotificationSettings, next: boolean) {
    if (!values) return;
    const before = values;
    setValues({ ...values, [key]: next });
    setBusy(key);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ notifications: NotificationSettings }>('/api/account/notifications', {
        method: 'PATCH',
        json: { [key]: next }
      });
      setValues(r.notifications);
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
    <div className="space-y-4">
      <div className="panel p-5">
        <h2 className="mb-1 text-sm font-semibold text-gold-200">{t(lang, 'طرق التوصيل', 'Delivery channels')}</h2>
        <ToggleRow
          title={t(lang, 'إشعارات الموبايل', 'Device notifications')}
          hint={t(lang, 'إشعارات على الجهاز أو التطبيق.', 'Push to your device or the installed app.')}
          checked={values.push}
          disabled={busy === 'push'}
          onChange={(v) => update('push', v)}
        />
        <ToggleRow
          title={t(lang, 'نسخة على تيليجرام', 'Telegram copy')}
          hint={t(lang, 'لو حسابك مربوط بتليجرام.', 'Only if your account is linked to Telegram.')}
          checked={values.telegram}
          disabled={busy === 'telegram'}
          onChange={(v) => update('telegram', v)}
        />
        <ToggleRow
          title={t(lang, 'تنبيه المكافأة اليومية', 'Daily bonus reminder')}
          hint={t(lang, 'تنبيه واحد بالليل لو لسه ما اخدتش مكافأة اليوم.', 'One evening nudge when the daily bonus is unclaimed.')}
          checked={values.dailyReminder}
          disabled={busy === 'dailyReminder'}
          onChange={(v) => update('dailyReminder', v)}
        />
      </div>

      <div className="panel p-5">
        <h2 className="mb-1 text-sm font-semibold text-gold-200">{t(lang, 'أنواع الإشعارات', 'Notification types')}</h2>
        <ToggleRow
          title={t(lang, 'المجتمع', 'Community')}
          hint={t(lang, 'متابعة جديدة، إعجاب، تعليق، حالة فيديو.', 'New follower, like, comment, video status.')}
          checked={values.community}
          disabled={busy === 'community'}
          onChange={(v) => update('community', v)}
        />
        <ToggleRow
          title={t(lang, 'المكافآت والأرباح', 'Rewards and earnings')}
          hint={t(lang, 'نتائج الحملات وتحديثات الأرباح.', 'Campaign results and earnings updates.')}
          checked={values.rewards}
          disabled={busy === 'rewards'}
          onChange={(v) => update('rewards', v)}
        />
        <p className="mt-3 text-[11px] leading-relaxed text-white/40">
          {t(
            lang,
            'إشعارات الأمان والدعم بتوصل دايمًا ومش بتتقفل، عشان أي تغيير على حسابك يوصلك.',
            'Security and support notices always arrive and cannot be switched off, so you never miss a change to your account.'
          )}
        </p>
      </div>

      <div aria-live="polite" className="text-xs">
        {err ? <p className="text-red-300">{err}</p> : msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
    </div>
  );
}
